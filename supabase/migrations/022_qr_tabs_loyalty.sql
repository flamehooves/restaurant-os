-- Migration 022: QR orders join the table's open tab, guests can follow their orders and points
-- Run in Supabase SQL Editor (after 021). Safe to run twice.
--
-- Before this, QR orders were saved as a separate "in_progress" order that the POS never
-- opens (it only opens status 'draft' tabs), so they could not be billed at the counter
-- and their loyalty points were never credited.
-- Now a QR order is added to the table's open tab (or opens one). When the cashier bills
-- the tab, the POS credits points to the guest's phone as for any other bill.
-- Each QR order gives the guest's phone a private token; qr_my_orders(tokens) shows only
-- those orders, their kitchen progress and the points they earn.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS qr_order_tokens (
  token            TEXT PRIMARY KEY DEFAULT encode(gen_random_bytes(16), 'hex'),
  order_id         UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  kitchen_order_id UUID REFERENCES kitchen_orders(id) ON DELETE SET NULL,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS qr_order_tokens_order ON qr_order_tokens (order_id);
-- Only the functions below touch it
ALTER TABLE qr_order_tokens ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON qr_order_tokens FROM anon, authenticated;

-- 10-digit Indian mobile from whatever was typed (+91 98765 43210 → 9876543210)
CREATE OR REPLACE FUNCTION phone10(p TEXT) RETURNS TEXT
LANGUAGE sql IMMUTABLE AS $$
  SELECT nullif(right(regexp_replace(coalesce(p, ''), '\D', '', 'g'), 10), '')
$$;

CREATE OR REPLACE FUNCTION place_qr_order(
  p_table_id UUID, p_items JSONB, p_name TEXT DEFAULT NULL, p_phone TEXT DEFAULT NULL, p_note TEXT DEFAULT NULL
) RETURNS JSON
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  t        RECORD;
  org      RECORD;
  n        INT;
  line     JSONB;
  mi       RECORD;
  qty      INT;
  v_qty    INT := 0;
  v_note   TEXT;
  v_round  NUMERIC(10,2) := 0;
  v_order  UUID;
  v_num    TEXT;
  v_ko     UUID;
  v_oi     UUID;
  v_token  TEXT;
  v_new    BOOLEAN := false;
  v_sub    NUMERIC(10,2);
  v_name   TEXT := nullif(left(btrim(coalesce(p_name, '')), 80), '');
  v_phone  TEXT := phone10(p_phone);
  v_req    TEXT := nullif(left(btrim(coalesce(p_note, '')), 200), '');
BEGIN
  SELECT rt.id, rt.number, rt.outlet_id INTO t FROM restaurant_tables rt WHERE rt.id = p_table_id;
  IF t.id IS NULL THEN RAISE EXCEPTION 'Table not found' USING ERRCODE = 'P0002'; END IF;
  SELECT o.id, o.plan INTO org FROM organizations o JOIN outlets ou ON ou.organization_id = o.id WHERE ou.id = t.outlet_id;
  IF v_phone IS NOT NULL AND length(v_phone) < 10 THEN v_phone := NULL; END IF;

  IF jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'The order is empty' USING ERRCODE = '22023';
  END IF;
  IF jsonb_array_length(p_items) > 40 THEN
    RAISE EXCEPTION 'Too many different dishes in one order' USING ERRCODE = '54000';
  END IF;

  -- Rate limits (rounds per table, QR orders per outlet, in 10 minutes)
  SELECT count(*) INTO n FROM qr_order_tokens q JOIN orders o ON o.id = q.order_id
    WHERE o.table_id = t.id AND q.created_at > now() - interval '10 minutes';
  IF n >= 5 THEN RAISE EXCEPTION 'Too many orders from this table. Please ask your server.' USING ERRCODE = '54000'; END IF;
  SELECT count(*) INTO n FROM qr_order_tokens q JOIN orders o ON o.id = q.order_id
    WHERE o.outlet_id = t.outlet_id AND q.created_at > now() - interval '10 minutes';
  IF n >= 60 THEN RAISE EXCEPTION 'Too many QR orders right now. Please ask your server.' USING ERRCODE = '54000'; END IF;

  -- Free plans: monthly sales cap (src/lib/plans.ts)
  SELECT coalesce(sum(least(greatest(coalesce((e->>'quantity')::INT, 0), 0), 50)), 0) INTO v_qty FROM jsonb_array_elements(p_items) e;
  IF org.plan IN ('resto_free', 'tea_free')
     AND items_sold_this_month(t.outlet_id) + v_qty > (CASE org.plan WHEN 'resto_free' THEN 500 ELSE 250 END) THEN
    RAISE EXCEPTION 'This restaurant cannot take QR orders right now. Please order with your server.' USING ERRCODE = '54000';
  END IF;

  -- The table's open tab (what the POS bills), or a new one
  SELECT id, order_number INTO v_order, v_num FROM orders
    WHERE outlet_id = t.outlet_id AND table_number = t.number AND status = 'draft'
    ORDER BY created_at DESC LIMIT 1;
  IF v_order IS NULL THEN
    v_new := true;
    v_num := '#' || right((extract(epoch FROM clock_timestamp()) * 1000)::BIGINT::TEXT, 4);
    INSERT INTO orders (outlet_id, order_number, type, status, table_id, table_number, customer_name, customer_phone,
                        source, subtotal, tax_amount, total, payment_status, notes)
    VALUES (t.outlet_id, v_num, 'dine_in', 'draft', t.id, t.number, v_name, v_phone,
            'qr', 0, 0, 0, 'pending', v_req)
    RETURNING id INTO v_order;
  ELSE
    -- Keep the first guest's details; fill them in if the tab had none
    UPDATE orders SET customer_name = coalesce(customer_name, v_name), customer_phone = coalesce(customer_phone, v_phone)
    WHERE id = v_order;
  END IF;

  INSERT INTO kitchen_orders (order_id, outlet_id, order_number, table_name, source, status, customer_name, customer_phone)
  VALUES (v_order, t.outlet_id, v_num, 'Table ' || t.number, 'qr', 'new', v_name, v_phone)
  RETURNING id INTO v_ko;

  FOR line IN SELECT * FROM jsonb_array_elements(p_items) LOOP
    qty := least(greatest(coalesce((line->>'quantity')::INT, 0), 0), 50);
    IF qty = 0 THEN CONTINUE; END IF;
    SELECT m.id, m.name, m.price INTO mi FROM menu_items m
      WHERE m.id = (line->>'menu_item_id')::UUID AND m.organization_id = org.id AND m.is_available IS TRUE;
    IF mi.id IS NULL THEN RAISE EXCEPTION 'A dish in your order is no longer available' USING ERRCODE = 'P0002'; END IF;
    v_note := nullif(left(btrim(coalesce(line->>'notes', '')), 120), '');
    INSERT INTO order_items (order_id, menu_item_id, name, quantity, unit_price, total, notes)
    VALUES (v_order, mi.id, mi.name, qty, mi.price, mi.price * qty, v_note)
    RETURNING id INTO v_oi;
    INSERT INTO kitchen_order_items (kitchen_order_id, order_item_id, name, quantity, notes)
    VALUES (v_ko, v_oi, mi.name, qty, nullif(concat_ws(' · ', v_note, v_req), ''));
    v_round := v_round + mi.price * qty;
  END LOOP;
  IF v_round = 0 THEN RAISE EXCEPTION 'The order is empty' USING ERRCODE = '22023'; END IF;

  -- Tab totals with 5% GST, as the POS works them out
  SELECT coalesce(sum(total), 0) INTO v_sub FROM order_items WHERE order_id = v_order AND coalesce(status, 'active') <> 'void';
  UPDATE orders SET subtotal = v_sub, tax_amount = round(v_sub * 0.05, 2), total = v_sub + round(v_sub * 0.05, 2), updated_at = now()
  WHERE id = v_order;

  IF v_new THEN
    UPDATE restaurant_tables SET status = 'occupied', occupied_since = coalesce(occupied_since, now()), current_order_id = v_order
    WHERE id = t.id;
    INSERT INTO table_sessions (outlet_id, table_id, table_number, order_id, order_number, occupied_at)
    VALUES (t.outlet_id, t.id, t.number, v_order, v_num, now());
  END IF;

  INSERT INTO qr_order_tokens (order_id, kitchen_order_id) VALUES (v_order, v_ko) RETURNING token INTO v_token;

  RETURN json_build_object('token', v_token, 'order_id', v_order, 'order_number', v_num,
                           'round_total', v_round + round(v_round * 0.05, 2));
END $$;

REVOKE ALL ON FUNCTION place_qr_order(UUID, JSONB, TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION place_qr_order(UUID, JSONB, TEXT, TEXT, TEXT) TO anon, authenticated;

-- The guest's own orders (by token): kitchen progress, bill and loyalty points.
-- Points follow the POS: 1 point per rupee of the paid bill, credited when the cashier bills.
CREATE OR REPLACE FUNCTION qr_my_orders(p_tokens TEXT[]) RETURNS JSON
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  WITH mine AS (
    SELECT q.token, q.created_at AS placed_at, q.kitchen_order_id, o.*, ou.organization_id AS org_id, ou.name AS outlet_name
    FROM qr_order_tokens q
    JOIN orders o   ON o.id = q.order_id
    JOIN outlets ou ON ou.id = o.outlet_id
    WHERE q.token = ANY (p_tokens[1:50]) AND q.created_at > now() - interval '30 days'
  )
  SELECT coalesce(json_agg(json_build_object(
    'token', m.token,
    'tab_key', left(md5(m.id::TEXT), 12),
    'placed_at', m.placed_at,
    'order_number', m.order_number,
    'table', m.table_number,
    'outlet', m.outlet_name,
    'tab_status', CASE WHEN m.status = 'cancelled' THEN 'cancelled' WHEN m.payment_status IN ('paid', 'partially_refunded', 'refunded') THEN 'paid' ELSE 'open' END,
    'tab_total', m.total,
    'phone_last4', right(m.customer_phone, 4),
    'kitchen_status', ko.status,
    'items', (SELECT coalesce(json_agg(json_build_object('name', ki.name, 'quantity', ki.quantity, 'notes', ki.notes,
                                                          'ready', ki.is_ready, 'void', ki.is_void) ORDER BY ki.name), '[]'::json)
              FROM kitchen_order_items ki WHERE ki.kitchen_order_id = m.kitchen_order_id),
    'round_total', (SELECT coalesce(sum(oi.total), 0) * 1.05 FROM kitchen_order_items ki
                    JOIN order_items oi ON oi.id = ki.order_item_id
                    WHERE ki.kitchen_order_id = m.kitchen_order_id AND NOT ki.is_void),
    'points', CASE WHEN m.customer_phone IS NULL THEN 0 ELSE floor(m.total)::INT END,
    'balance', (SELECT c.loyalty_points FROM customers c
                WHERE c.organization_id = m.org_id AND phone10(c.phone) = phone10(m.customer_phone)
                ORDER BY c.last_visit_at DESC NULLS LAST LIMIT 1),
    'tier', (SELECT c.tier FROM customers c
             WHERE c.organization_id = m.org_id AND phone10(c.phone) = phone10(m.customer_phone)
             ORDER BY c.last_visit_at DESC NULLS LAST LIMIT 1),
    'redeem_at', lc.redemption_threshold,
    'redeem_value', lc.redemption_value
  ) ORDER BY m.placed_at DESC), '[]'::json)
  FROM mine m
  LEFT JOIN kitchen_orders ko ON ko.id = m.kitchen_order_id
  LEFT JOIN loyalty_config lc ON lc.organization_id = m.org_id
$$;
REVOKE ALL ON FUNCTION qr_my_orders(TEXT[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION qr_my_orders(TEXT[]) TO anon, authenticated;

-- Add a phone after ordering, to earn points on this tab (only while it is unpaid and has none)
CREATE OR REPLACE FUNCTION qr_set_phone(p_token TEXT, p_phone TEXT, p_name TEXT DEFAULT NULL) RETURNS BOOLEAN
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_phone TEXT := phone10(p_phone); v_order UUID;
BEGIN
  IF v_phone IS NULL OR length(v_phone) < 10 THEN RAISE EXCEPTION 'Enter a 10-digit mobile number' USING ERRCODE = '22023'; END IF;
  SELECT order_id INTO v_order FROM qr_order_tokens WHERE token = p_token AND created_at > now() - interval '1 day';
  IF v_order IS NULL THEN RETURN false; END IF;
  UPDATE orders SET customer_phone = v_phone, customer_name = coalesce(customer_name, nullif(left(btrim(coalesce(p_name, '')), 80), ''))
  WHERE id = v_order AND payment_status = 'pending' AND customer_phone IS NULL;
  RETURN FOUND;
END $$;
REVOKE ALL ON FUNCTION qr_set_phone(TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION qr_set_phone(TEXT, TEXT, TEXT) TO anon, authenticated;

-- Tokens are only useful for a while
CREATE OR REPLACE FUNCTION purge_old_qr_tokens() RETURNS VOID LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  DELETE FROM qr_order_tokens WHERE created_at < now() - interval '30 days'
$$;
REVOKE ALL ON FUNCTION purge_old_qr_tokens() FROM PUBLIC;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    PERFORM cron.schedule('restos-qr-tokens', '45 2 * * *', 'SELECT purge_old_qr_tokens()');
  END IF;
END $$;

-- What the QR page shows at the top: restaurant name and logo, outlet, table, loyalty rules
CREATE OR REPLACE FUNCTION qr_table_info(p_table_id UUID) RETURNS JSON
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT json_build_object(
    'table_id', rt.id, 'table', rt.number, 'outlet_id', ou.id, 'outlet', ou.name,
    'org_id', o.id, 'name', o.name, 'logo', o.logo_url,
    'loyalty', CASE WHEN lc.id IS NULL THEN NULL ELSE json_build_object('redeem_at', lc.redemption_threshold, 'redeem_value', lc.redemption_value) END
  )
  FROM restaurant_tables rt
  JOIN outlets ou ON ou.id = rt.outlet_id
  JOIN organizations o ON o.id = ou.organization_id
  LEFT JOIN loyalty_config lc ON lc.organization_id = o.id
  WHERE rt.id = p_table_id
$$;
REVOKE ALL ON FUNCTION qr_table_info(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION qr_table_info(UUID) TO anon, authenticated;
