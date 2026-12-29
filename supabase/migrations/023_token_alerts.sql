-- Migration 023: token alerts. How a customer learns their token and hears it is ready.
-- Run in Supabase SQL Editor (after 022). Safe to run twice.
--
-- Settings → Token alerts (organizations.token_alerts) switches each way on or off:
--   printed token slip + phone tracker (/t/<token>), WhatsApp tap-to-send (staff),
--   automatic WhatsApp (Meta Cloud API) or SMS (MSG91), and a webhook for guest pagers.
-- Automatic messages and webhooks are sent from the database with pg_net:
--   enable it in Database → Extensions (pg_net). Without it they are logged as skipped.
-- Provider keys live in notify_secrets, which no browser can read; only these functions use them.

ALTER TABLE organizations ADD COLUMN IF NOT EXISTS token_alerts JSONB NOT NULL DEFAULT '{}'::jsonb;

CREATE TABLE IF NOT EXISTS notify_secrets (
  organization_id UUID PRIMARY KEY REFERENCES organizations(id) ON DELETE CASCADE,
  wa_token        TEXT,
  sms_authkey     TEXT,
  webhook_secret  TEXT,
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE notify_secrets ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON notify_secrets FROM anon, authenticated;

CREATE TABLE IF NOT EXISTS notify_log (
  id               BIGSERIAL PRIMARY KEY,
  organization_id  UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  kitchen_order_id UUID REFERENCES kitchen_orders(id) ON DELETE SET NULL,
  event            TEXT NOT NULL,      -- token | ready | test
  channel          TEXT NOT NULL,      -- webhook | whatsapp | sms
  status           TEXT NOT NULL,      -- sent | skipped | error
  detail           TEXT,
  request_id       BIGINT,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS notify_log_once ON notify_log (kitchen_order_id, event, channel) WHERE kitchen_order_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS notify_log_org ON notify_log (organization_id, created_at DESC);
ALTER TABLE notify_log ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON notify_log FROM anon;
DROP POLICY IF EXISTS notify_log_read ON notify_log;
CREATE POLICY notify_log_read ON notify_log FOR SELECT TO authenticated
  USING (organization_id = (SELECT s.organization_id FROM staff s WHERE s.id = auth.uid()));
GRANT SELECT ON notify_log TO authenticated;

-- The signed-in owner's organization, or NULL
CREATE OR REPLACE FUNCTION my_owner_org() RETURNS UUID
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT organization_id FROM staff WHERE id = auth.uid() AND role = 'owner' AND coalesce(is_active, true)
$$;
REVOKE ALL ON FUNCTION my_owner_org() FROM PUBLIC;

-- Save provider keys (owner only). NULL keeps a key, '' removes it.
CREATE OR REPLACE FUNCTION set_notify_secrets(p_wa_token TEXT DEFAULT NULL, p_sms_authkey TEXT DEFAULT NULL, p_webhook_secret TEXT DEFAULT NULL)
RETURNS JSON LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_org UUID := my_owner_org();
BEGIN
  IF v_org IS NULL THEN RAISE EXCEPTION 'Only the owner can change message keys' USING ERRCODE = '42501'; END IF;
  INSERT INTO notify_secrets (organization_id) VALUES (v_org) ON CONFLICT DO NOTHING;
  UPDATE notify_secrets SET
    wa_token       = CASE WHEN p_wa_token IS NULL THEN wa_token ELSE nullif(btrim(p_wa_token), '') END,
    sms_authkey    = CASE WHEN p_sms_authkey IS NULL THEN sms_authkey ELSE nullif(btrim(p_sms_authkey), '') END,
    webhook_secret = CASE WHEN p_webhook_secret IS NULL THEN webhook_secret ELSE nullif(btrim(p_webhook_secret), '') END,
    updated_at = now()
  WHERE organization_id = v_org;
  RETURN notify_secret_status();
END $$;

-- Which keys are saved (never the keys themselves), and whether pg_net is on
CREATE OR REPLACE FUNCTION notify_secret_status() RETURNS JSON
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT json_build_object(
    'wa_token', coalesce((SELECT wa_token IS NOT NULL FROM notify_secrets WHERE organization_id = my_owner_org()), false),
    'sms_authkey', coalesce((SELECT sms_authkey IS NOT NULL FROM notify_secrets WHERE organization_id = my_owner_org()), false),
    'webhook_secret', coalesce((SELECT webhook_secret IS NOT NULL FROM notify_secrets WHERE organization_id = my_owner_org()), false),
    'pg_net', EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_net')
  )
$$;
REVOKE ALL ON FUNCTION set_notify_secrets(TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION set_notify_secrets(TEXT, TEXT, TEXT) TO authenticated;
REVOKE ALL ON FUNCTION notify_secret_status() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION notify_secret_status() TO authenticated;

-- One HTTP call through pg_net, logged. Never raises: an alert must not stop an order.
CREATE OR REPLACE FUNCTION restos_http(p_org UUID, p_ko UUID, p_event TEXT, p_channel TEXT, p_url TEXT, p_body JSONB, p_headers JSONB)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, extensions AS $$
DECLARE v_log BIGINT; v_req BIGINT;
BEGIN
  INSERT INTO notify_log (organization_id, kitchen_order_id, event, channel, status)
  VALUES (p_org, p_ko, p_event, p_channel, 'sent')
  ON CONFLICT DO NOTHING RETURNING id INTO v_log;
  IF v_log IS NULL THEN RETURN; END IF;           -- already sent for this ticket
  IF NOT EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_net') THEN
    UPDATE notify_log SET status = 'skipped', detail = 'pg_net is not enabled' WHERE id = v_log;
    RETURN;
  END IF;
  BEGIN
    EXECUTE 'SELECT net.http_post(url := $1, body := $2, headers := $3, timeout_milliseconds := 8000)'
      INTO v_req USING p_url, p_body, p_headers;
    UPDATE notify_log SET request_id = v_req WHERE id = v_log;
  EXCEPTION WHEN OTHERS THEN
    UPDATE notify_log SET status = 'error', detail = left(SQLERRM, 300) WHERE id = v_log;
  END;
END $$;
REVOKE ALL ON FUNCTION restos_http(UUID, UUID, TEXT, TEXT, TEXT, JSONB, JSONB) FROM PUBLIC;

-- Send the alerts switched on for one ticket and event ('token' when a token is issued, 'ready')
CREATE OR REPLACE FUNCTION restos_notify(p_ko UUID, p_event TEXT, p_test_channel TEXT DEFAULT NULL, p_test_phone TEXT DEFAULT NULL)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, extensions AS $$
DECLARE
  ko    RECORD;
  org   RECORD;
  sec   RECORD;
  cfg   JSONB;
  v_tok TEXT;
  v_num TEXT;
  v_link TEXT;
  v_phone TEXT;
  v_body JSONB;
  v_chan TEXT;
  v_tmpl TEXT;
  v_raw TEXT;
BEGIN
  IF p_test_channel IS NULL THEN
    SELECT k.id, k.outlet_id, k.order_number, k.token_number, k.status, k.source,
           coalesce(k.customer_phone, o.customer_phone) AS phone, ou.name AS outlet, ou.organization_id AS org_id
      INTO ko
      FROM kitchen_orders k JOIN outlets ou ON ou.id = k.outlet_id LEFT JOIN orders o ON o.id = k.order_id
     WHERE k.id = p_ko;
    IF ko.id IS NULL THEN RETURN; END IF;
    SELECT id, name, token_alerts INTO org FROM organizations WHERE id = ko.org_id;
  ELSE
    -- A made-up ticket for the test
    SELECT NULL::UUID AS id, '#47'::TEXT AS order_number, 'ready'::TEXT AS status, 'test'::TEXT AS source, 'Test'::TEXT AS outlet INTO ko;
    SELECT id, name, token_alerts INTO org FROM organizations WHERE id = my_owner_org();
    IF org.id IS NULL THEN RAISE EXCEPTION 'Only the owner can send a test' USING ERRCODE = '42501'; END IF;
  END IF;
  cfg := coalesce(org.token_alerts, '{}'::jsonb);
  SELECT * INTO sec FROM notify_secrets WHERE organization_id = org.id;

  IF p_test_channel IS NULL THEN
    -- Handed over at billing (biscuits and the like): nothing to tell
    IF p_event = 'token' AND ko.status = 'served' THEN RETURN; END IF;
    SELECT token INTO v_tok FROM qr_order_tokens WHERE kitchen_order_id = ko.id ORDER BY created_at LIMIT 1;
    v_num := coalesce(ko.token_number::TEXT, nullif(regexp_replace(coalesce(ko.order_number, ''), '\D', '', 'g'), ''), '');
    v_phone := phone10(ko.phone);
  ELSE
    v_tok := 'test'; v_num := '47'; v_phone := phone10(p_test_phone);
  END IF;
  IF v_tok IS NOT NULL AND coalesce(cfg->>'siteUrl', '') ~ '^https?://' THEN
    v_link := rtrim(cfg->>'siteUrl', '/') || '/t/' || v_tok;
  END IF;

  -- Webhook (guest pager bridge or any system)
  IF (p_test_channel IS NULL OR p_test_channel = 'webhook')
     AND coalesce(cfg#>>'{webhook,url}', '') ~ '^https://'
     AND coalesce((cfg#>>ARRAY['webhook','events',p_event])::BOOLEAN, p_test_channel IS NOT NULL OR true) THEN
    v_body := jsonb_build_object(
      'event', 'order.' || p_event, 'token_number', v_num, 'order_number', coalesce(ko.order_number, '#47'),
      'status', coalesce(ko.status, 'ready'), 'restaurant', org.name, 'outlet', ko.outlet, 'source', ko.source,
      'tracker_url', v_link, 'at', now());
    IF coalesce((cfg#>>'{webhook,includePhone}')::BOOLEAN, false) AND v_phone IS NOT NULL THEN
      v_body := v_body || jsonb_build_object('customer_phone', '91' || v_phone);
    END IF;
    v_raw := v_body::TEXT;
    PERFORM restos_http(org.id, ko.id, p_event, 'webhook', cfg#>>'{webhook,url}', v_body,
      jsonb_build_object('Content-Type', 'application/json', 'X-Restos-Event', 'order.' || p_event)
      || CASE WHEN sec.webhook_secret IS NULL THEN '{}'::jsonb
              ELSE jsonb_build_object('X-Restos-Signature', 'sha256=' || encode(hmac(v_raw, sec.webhook_secret, 'sha256'), 'hex')) END);
  END IF;

  -- Automatic message to the customer's phone
  v_chan := coalesce(cfg#>>'{auto,channel}', 'off');
  IF p_test_channel IS NOT NULL THEN v_chan := CASE WHEN p_test_channel IN ('whatsapp', 'sms') THEN p_test_channel ELSE 'off' END; END IF;
  IF v_chan IN ('whatsapp', 'sms') AND v_phone IS NOT NULL AND length(v_phone) = 10
     AND (p_test_channel IS NOT NULL OR coalesce((cfg#>>ARRAY['auto','events',p_event])::BOOLEAN, true)) THEN
    IF v_chan = 'whatsapp' AND sec.wa_token IS NOT NULL AND coalesce(cfg#>>'{auto,waPhoneId}', '') <> '' THEN
      v_tmpl := cfg#>>ARRAY['auto', CASE WHEN p_event = 'ready' THEN 'waTemplateReady' ELSE 'waTemplateToken' END];
      IF coalesce(v_tmpl, '') <> '' THEN
        PERFORM restos_http(org.id, ko.id, p_event, 'whatsapp',
          'https://graph.facebook.com/v21.0/' || (cfg#>>'{auto,waPhoneId}') || '/messages',
          jsonb_build_object('messaging_product', 'whatsapp', 'to', '91' || v_phone, 'type', 'template',
            'template', jsonb_build_object('name', v_tmpl,
              'language', jsonb_build_object('code', coalesce(nullif(cfg#>>'{auto,waLang}', ''), 'en')),
              'components', jsonb_build_array(jsonb_build_object('type', 'body', 'parameters',
                CASE WHEN p_event = 'ready'
                  THEN jsonb_build_array(jsonb_build_object('type', 'text', 'text', v_num), jsonb_build_object('type', 'text', 'text', org.name))
                  ELSE jsonb_build_array(jsonb_build_object('type', 'text', 'text', v_num), jsonb_build_object('type', 'text', 'text', org.name),
                                         jsonb_build_object('type', 'text', 'text', coalesce(v_link, '-'))) END)))),
          jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || sec.wa_token));
      END IF;
    ELSIF v_chan = 'sms' AND sec.sms_authkey IS NOT NULL THEN
      v_tmpl := cfg#>>ARRAY['auto', CASE WHEN p_event = 'ready' THEN 'smsTemplateReady' ELSE 'smsTemplateToken' END];
      IF coalesce(v_tmpl, '') <> '' THEN
        PERFORM restos_http(org.id, ko.id, p_event, 'sms', 'https://control.msg91.com/api/v5/flow',
          jsonb_build_object('template_id', v_tmpl, 'short_url', '0', 'recipients', jsonb_build_array(jsonb_build_object(
            'mobiles', '91' || v_phone, 'token', v_num, 'restaurant', left(org.name, 30), 'link', coalesce(v_link, '')))),
          jsonb_build_object('Content-Type', 'application/json', 'accept', 'application/json', 'authkey', sec.sms_authkey));
      END IF;
    END IF;
  END IF;
EXCEPTION WHEN OTHERS THEN
  -- Never block an order because of an alert
  IF p_test_channel IS NOT NULL THEN RAISE; END IF;
END $$;
REVOKE ALL ON FUNCTION restos_notify(UUID, TEXT, TEXT, TEXT) FROM PUBLIC;

-- Owner's "Send test" button in Settings
CREATE OR REPLACE FUNCTION notify_test(p_channel TEXT, p_phone TEXT DEFAULT NULL) RETURNS JSON
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_org UUID := my_owner_org(); v_since TIMESTAMPTZ := clock_timestamp();
BEGIN
  IF v_org IS NULL THEN RAISE EXCEPTION 'Only the owner can send a test' USING ERRCODE = '42501'; END IF;
  IF (SELECT count(*) FROM notify_log WHERE organization_id = v_org AND event = 'test' AND created_at > now() - interval '10 minutes') >= 10 THEN
    RAISE EXCEPTION 'Too many tests. Try again in a few minutes.' USING ERRCODE = '54000';
  END IF;
  PERFORM restos_notify(NULL, 'test', p_channel, p_phone);
  RETURN (SELECT coalesce(json_agg(json_build_object('channel', channel, 'status', status, 'detail', detail)), '[]'::json)
            FROM notify_log WHERE organization_id = v_org AND event = 'test' AND created_at >= v_since);
END $$;
REVOKE ALL ON FUNCTION notify_test(TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION notify_test(TEXT, TEXT) TO authenticated;

-- Token issued (QR order or counter bill) → 'token' alerts
CREATE OR REPLACE FUNCTION trg_token_alert() RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.kitchen_order_id IS NOT NULL THEN PERFORM restos_notify(NEW.kitchen_order_id, 'token'); END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS token_alert ON qr_order_tokens;
CREATE TRIGGER token_alert AFTER INSERT ON qr_order_tokens FOR EACH ROW EXECUTE FUNCTION trg_token_alert();

-- Ticket finished in the kitchen or at the station → 'ready' alerts
CREATE OR REPLACE FUNCTION trg_ready_alert() RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.status IN ('ready', 'served') AND OLD.status IN ('new', 'preparing') THEN
    PERFORM restos_notify(NEW.id, 'ready');
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS ready_alert ON kitchen_orders;
CREATE TRIGGER ready_alert AFTER UPDATE OF status ON kitchen_orders FOR EACH ROW EXECUTE FUNCTION trg_ready_alert();

-- A token for a counter bill (signed-in staff): the slip's QR, WhatsApp link and messages use it.
-- Saves the customer's phone on the ticket when given.
CREATE OR REPLACE FUNCTION issue_order_token(p_kitchen_order_id UUID, p_phone TEXT DEFAULT NULL) RETURNS TEXT
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE ko RECORD; v_tok TEXT; v_phone TEXT := phone10(p_phone);
BEGIN
  SELECT k.id, k.order_id INTO ko FROM kitchen_orders k JOIN outlets ou ON ou.id = k.outlet_id
   WHERE k.id = p_kitchen_order_id
     AND ou.organization_id = (SELECT s.organization_id FROM staff s WHERE s.id = auth.uid());
  IF ko.id IS NULL THEN RAISE EXCEPTION 'Order not found' USING ERRCODE = 'P0002'; END IF;
  IF v_phone IS NOT NULL AND length(v_phone) = 10 THEN
    UPDATE kitchen_orders SET customer_phone = v_phone WHERE id = ko.id;
    UPDATE orders SET customer_phone = coalesce(customer_phone, v_phone) WHERE id = ko.order_id;
  END IF;
  SELECT token INTO v_tok FROM qr_order_tokens WHERE kitchen_order_id = ko.id ORDER BY created_at LIMIT 1;
  IF v_tok IS NULL THEN
    INSERT INTO qr_order_tokens (order_id, kitchen_order_id) VALUES (ko.order_id, ko.id) RETURNING token INTO v_tok;
  END IF;
  RETURN v_tok;
END $$;
REVOKE ALL ON FUNCTION issue_order_token(UUID, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION issue_order_token(UUID, TEXT) TO authenticated;

-- The tracker page also needs the token number, the restaurant name and what "done" means there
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
    'token_number', ko.token_number,
    'restaurant', org.name,
    'done_action', coalesce(org.station_done_action, 'ready'),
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
  LEFT JOIN organizations org ON org.id = m.org_id
$$;
REVOKE ALL ON FUNCTION qr_my_orders(TEXT[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION qr_my_orders(TEXT[]) TO anon, authenticated;
