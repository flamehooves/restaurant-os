-- Migration 021: QR orders go through one checked function; anonymous visitors lose direct writes
-- Run in Supabase SQL Editor (after 020). Safe to run twice.
--
-- The anon key ships in every page, so anyone can call the database directly and skip
-- the website. Before this, a script could flood any restaurant's kitchen screen with
-- fake orders, set its own prices, or insert "paid" bills that inflate revenue.
-- Now the QR page calls place_qr_order(): prices come from the menu, the table must
-- exist, and each table and outlet has a rate limit. Signed-in staff are unaffected.

CREATE INDEX IF NOT EXISTS orders_qr_table_recent  ON orders (table_id, created_at)  WHERE source = 'qr';
CREATE INDEX IF NOT EXISTS orders_qr_outlet_recent ON orders (outlet_id, created_at) WHERE source = 'qr';

-- p_items: [{"menu_item_id": uuid, "quantity": int, "notes": text}, ...]
CREATE OR REPLACE FUNCTION place_qr_order(
  p_table_id UUID, p_items JSONB, p_name TEXT DEFAULT NULL, p_phone TEXT DEFAULT NULL, p_note TEXT DEFAULT NULL
) RETURNS JSON
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  t        RECORD;
  org      UUID;
  n        INT;
  line     JSONB;
  mi       RECORD;
  qty      INT;
  v_note   TEXT;
  v_sub    NUMERIC(10,2) := 0;
  v_order  UUID;
  v_ko     UUID;
  v_oi     UUID;
  v_num    TEXT := '#' || right((extract(epoch FROM clock_timestamp()) * 1000)::BIGINT::TEXT, 4);
  v_name   TEXT := nullif(left(btrim(coalesce(p_name, '')), 80), '');
  v_phone  TEXT := nullif(left(regexp_replace(coalesce(p_phone, ''), '[^0-9+ ]', '', 'g'), 20), '');
  v_req    TEXT := nullif(left(btrim(coalesce(p_note, '')), 200), '');
BEGIN
  SELECT rt.id, rt.number, rt.outlet_id INTO t FROM restaurant_tables rt WHERE rt.id = p_table_id;
  IF t.id IS NULL THEN RAISE EXCEPTION 'Table not found' USING ERRCODE = 'P0002'; END IF;
  SELECT organization_id INTO org FROM outlets WHERE id = t.outlet_id;

  IF jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'The order is empty' USING ERRCODE = '22023';
  END IF;
  IF jsonb_array_length(p_items) > 40 THEN
    RAISE EXCEPTION 'Too many different dishes in one order' USING ERRCODE = '54000';
  END IF;

  -- Rate limits: a table rarely orders more than a few rounds in 10 minutes
  SELECT count(*) INTO n FROM orders WHERE table_id = t.id AND source = 'qr' AND created_at > now() - interval '10 minutes';
  IF n >= 5 THEN RAISE EXCEPTION 'Too many orders from this table. Please ask your server.' USING ERRCODE = '54000'; END IF;
  SELECT count(*) INTO n FROM orders WHERE outlet_id = t.outlet_id AND source = 'qr' AND created_at > now() - interval '10 minutes';
  IF n >= 60 THEN RAISE EXCEPTION 'Too many QR orders right now. Please ask your server.' USING ERRCODE = '54000'; END IF;

  INSERT INTO orders (outlet_id, order_number, type, status, table_id, table_number, customer_name, customer_phone,
                      source, subtotal, tax_amount, total, payment_status, notes)
  VALUES (t.outlet_id, v_num, 'dine_in', 'in_progress', t.id, t.number, v_name, v_phone,
          'qr', 0, 0, 0, 'pending', v_req)
  RETURNING id INTO v_order;

  INSERT INTO kitchen_orders (order_id, outlet_id, order_number, table_name, source, status, customer_name, customer_phone)
  VALUES (v_order, t.outlet_id, v_num, 'Table ' || t.number, 'qr', 'new', v_name, v_phone)
  RETURNING id INTO v_ko;

  FOR line IN SELECT * FROM jsonb_array_elements(p_items) LOOP
    qty := least(greatest(coalesce((line->>'quantity')::INT, 0), 0), 50);
    IF qty = 0 THEN CONTINUE; END IF;
    SELECT m.id, m.name, m.price INTO mi FROM menu_items m
      WHERE m.id = (line->>'menu_item_id')::UUID AND m.organization_id = org AND m.is_available IS TRUE;
    IF mi.id IS NULL THEN RAISE EXCEPTION 'A dish in your order is no longer available' USING ERRCODE = 'P0002'; END IF;
    v_note := nullif(left(btrim(coalesce(line->>'notes', '')), 120), '');

    INSERT INTO order_items (order_id, menu_item_id, name, quantity, unit_price, total, notes)
    VALUES (v_order, mi.id, mi.name, qty, mi.price, mi.price * qty, v_note)
    RETURNING id INTO v_oi;
    INSERT INTO kitchen_order_items (kitchen_order_id, order_item_id, name, quantity, notes)
    VALUES (v_ko, v_oi, mi.name, qty, nullif(concat_ws(' · ', v_note, v_req), ''));
    v_sub := v_sub + mi.price * qty;
  END LOOP;

  IF v_sub = 0 THEN RAISE EXCEPTION 'The order is empty' USING ERRCODE = '22023'; END IF;
  -- 5% GST, the same rate the QR page shows
  UPDATE orders SET subtotal = v_sub, tax_amount = round(v_sub * 0.05, 2), total = v_sub + round(v_sub * 0.05, 2)
  WHERE id = v_order;

  UPDATE restaurant_tables SET status = 'occupied', occupied_since = coalesce(occupied_since, now()), current_order_id = v_order
  WHERE id = t.id;
  INSERT INTO table_sessions (outlet_id, table_id, table_number, order_id, order_number, occupied_at)
  VALUES (t.outlet_id, t.id, t.number, v_order, v_num, now());

  RETURN json_build_object('order_id', v_order, 'order_number', v_num, 'subtotal', v_sub,
                           'total', v_sub + round(v_sub * 0.05, 2));
END $$;

REVOKE ALL ON FUNCTION place_qr_order(UUID, JSONB, TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION place_qr_order(UUID, JSONB, TEXT, TEXT, TEXT) TO anon, authenticated;

-- Anonymous visitors no longer write to these tables directly
DROP POLICY IF EXISTS "anon_insert_orders"          ON orders;
DROP POLICY IF EXISTS "anon_insert_order_items"     ON order_items;
DROP POLICY IF EXISTS "anon_insert_kitchen_orders"  ON kitchen_orders;
DROP POLICY IF EXISTS "anon_insert_kitchen_items"   ON kitchen_order_items;
DROP POLICY IF EXISTS "anon_insert_sessions"        ON table_sessions;
DROP POLICY IF EXISTS "anon_update_sessions"        ON table_sessions;
DROP POLICY IF EXISTS "anon_update_tables"          ON restaurant_tables;
REVOKE INSERT, UPDATE, DELETE ON orders, order_items, kitchen_orders, kitchen_order_items, table_sessions, restaurant_tables FROM anon;

-- Free Tea Shop plan (src/lib/plans.ts, organizations.plan = 'tea_free'):
-- items sold this calendar month (India time), for the 250 a month limit
CREATE OR REPLACE FUNCTION items_sold_this_month(p_outlet UUID) RETURNS INT
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public AS $$
  SELECT coalesce(sum(oi.quantity), 0)::INT
  FROM order_items oi JOIN orders o ON o.id = oi.order_id
  WHERE o.outlet_id = p_outlet
    AND o.created_at >= (date_trunc('month', now() AT TIME ZONE 'Asia/Kolkata') AT TIME ZONE 'Asia/Kolkata')
    AND coalesce(o.status, '') NOT IN ('draft', 'cancelled')
    AND coalesce(oi.status, 'active') <> 'void'
$$;
GRANT EXECUTE ON FUNCTION items_sold_this_month(UUID) TO authenticated;
