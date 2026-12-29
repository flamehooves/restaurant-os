-- Migration 020: privacy and legal records.
-- Run in the Supabase SQL Editor after 019.
--
--  * legal_acceptances: who accepted which version of the Terms / Privacy Policy, when.
--  * privacy_requests: access / correction / deletion / marketing opt-out requests from
--    restaurant guests (public form, via submit_privacy_request) and from account holders
--    (Settings), plus subscription cancellations. Answered within 30 days.
--  * customers.marketing_opt_in: guests opt in (never pre-ticked) and can opt out.
--  * erase_customer(): a restaurant deletes one guest's personal data on request.
--  * apply_data_retention(): enforces the retention limits in the Privacy Policy.
--    Scheduled daily with pg_cron when that extension is enabled.

-- ── Acceptance of the Terms and Privacy Policy ──────────────────────────────
CREATE TABLE IF NOT EXISTS legal_acceptances (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  organization_id UUID REFERENCES organizations(id) ON DELETE SET NULL,
  document        TEXT NOT NULL CHECK (document IN ('terms', 'privacy')),
  version         TEXT NOT NULL,
  accepted_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  user_agent      TEXT,
  UNIQUE (user_id, document, version)
);
ALTER TABLE legal_acceptances ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "own_rows" ON legal_acceptances;
CREATE POLICY "own_rows" ON legal_acceptances FOR ALL TO authenticated
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
-- Records are kept as proof of consent: no UPDATE or DELETE from the app.
REVOKE UPDATE, DELETE ON legal_acceptances FROM authenticated;

-- ── Privacy and account requests ────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS privacy_requests (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
  outlet_id       UUID REFERENCES outlets(id) ON DELETE SET NULL,
  user_id         UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  source          TEXT NOT NULL DEFAULT 'guest' CHECK (source IN ('guest', 'account')),
  kind            TEXT NOT NULL CHECK (kind IN (
                    'access', 'correction', 'deletion', 'withdraw_marketing',
                    'data_export', 'account_deletion', 'cancel_subscription', 'other')),
  requester_name  TEXT,
  contact         TEXT NOT NULL,
  details         TEXT,
  status          TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'done', 'rejected')),
  resolution_note TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  due_at          TIMESTAMPTZ NOT NULL DEFAULT now() + INTERVAL '30 days',
  resolved_at     TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS privacy_requests_org ON privacy_requests (organization_id, status, created_at DESC);
ALTER TABLE privacy_requests ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "auth_all" ON privacy_requests;
CREATE POLICY "auth_all" ON privacy_requests FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- Public form (anon). Ties the request to a restaurant when it comes from a table QR.
CREATE OR REPLACE FUNCTION submit_privacy_request(
  p_kind TEXT, p_contact TEXT, p_name TEXT DEFAULT NULL, p_details TEXT DEFAULT NULL, p_table_id UUID DEFAULT NULL
) RETURNS UUID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_outlet UUID; v_org UUID; v_id UUID; v_contact TEXT := left(trim(coalesce(p_contact, '')), 200);
BEGIN
  IF p_kind NOT IN ('access', 'correction', 'deletion', 'withdraw_marketing', 'other') THEN
    RAISE EXCEPTION 'Unknown request type';
  END IF;
  IF length(v_contact) < 5 THEN RAISE EXCEPTION 'Enter a phone number or email we can reply to'; END IF;
  -- Light abuse limit: 5 requests per contact per day
  IF (SELECT count(*) FROM privacy_requests WHERE contact = v_contact AND created_at > now() - INTERVAL '1 day') >= 5 THEN
    RAISE EXCEPTION 'Too many requests today. Please try again tomorrow.';
  END IF;
  IF p_table_id IS NOT NULL THEN
    SELECT t.outlet_id, o.organization_id INTO v_outlet, v_org
    FROM restaurant_tables t JOIN outlets o ON o.id = t.outlet_id WHERE t.id = p_table_id;
  END IF;
  INSERT INTO privacy_requests (organization_id, outlet_id, source, kind, requester_name, contact, details)
  VALUES (v_org, v_outlet, 'guest', p_kind, left(nullif(trim(p_name), ''), 120), v_contact, left(nullif(trim(p_details), ''), 2000))
  RETURNING id INTO v_id;
  -- Opting out of marketing takes effect at once
  IF p_kind = 'withdraw_marketing' AND v_org IS NOT NULL THEN
    UPDATE customers SET marketing_opt_in = false, marketing_opt_out_at = now()
    WHERE organization_id = v_org AND regexp_replace(phone, '\D', '', 'g') = regexp_replace(v_contact, '\D', '', 'g');
  END IF;
  RETURN v_id;
END $$;
GRANT EXECUTE ON FUNCTION submit_privacy_request(TEXT, TEXT, TEXT, TEXT, UUID) TO anon, authenticated;

-- ── Marketing consent on guests ─────────────────────────────────────────────
ALTER TABLE customers ADD COLUMN IF NOT EXISTS marketing_opt_in BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE customers ADD COLUMN IF NOT EXISTS marketing_opt_in_at TIMESTAMPTZ;
ALTER TABLE customers ADD COLUMN IF NOT EXISTS marketing_opt_out_at TIMESTAMPTZ;

-- ── Erase one guest (restaurant acting on a deletion request) ───────────────
-- Deletes the loyalty profile and removes name / phone / email from orders, kitchen
-- tickets and reviews. Order amounts stay (tax records) without the person attached.
CREATE OR REPLACE FUNCTION erase_customer(p_org UUID, p_phone TEXT)
RETURNS INT
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_digits TEXT := regexp_replace(coalesce(p_phone, ''), '\D', '', 'g'); v_n INT := 0; v_ids UUID[];
BEGIN
  IF NOT EXISTS (SELECT 1 FROM staff WHERE id = auth.uid() AND organization_id = p_org AND role IN ('owner', 'manager')) THEN
    RAISE EXCEPTION 'Only an owner or manager can erase customer data';
  END IF;
  IF length(v_digits) < 6 THEN RAISE EXCEPTION 'Enter the full phone number'; END IF;

  SELECT array_agg(id) INTO v_ids FROM customers
  WHERE organization_id = p_org AND right(regexp_replace(phone, '\D', '', 'g'), 10) = right(v_digits, 10);

  UPDATE orders SET customer_id = NULL, customer_name = NULL, customer_phone = NULL
  WHERE outlet_id IN (SELECT id FROM outlets WHERE organization_id = p_org)
    AND (customer_id = ANY(coalesce(v_ids, '{}')) OR right(regexp_replace(coalesce(customer_phone, ''), '\D', '', 'g'), 10) = right(v_digits, 10));
  GET DIAGNOSTICS v_n = ROW_COUNT;

  UPDATE kitchen_orders SET customer_name = NULL, customer_phone = NULL
  WHERE outlet_id IN (SELECT id FROM outlets WHERE organization_id = p_org)
    AND right(regexp_replace(coalesce(customer_phone, ''), '\D', '', 'g'), 10) = right(v_digits, 10);

  UPDATE reviews SET customer_name = NULL, customer_phone = NULL, customer_email = NULL
  WHERE organization_id = p_org AND right(regexp_replace(coalesce(customer_phone, ''), '\D', '', 'g'), 10) = right(v_digits, 10);

  DELETE FROM customers WHERE id = ANY(coalesce(v_ids, '{}'));
  RETURN v_n + coalesce(array_length(v_ids, 1), 0);
END $$;
GRANT EXECUTE ON FUNCTION erase_customer(UUID, TEXT) TO authenticated;

-- ── Retention limits (keep in step with src/lib/legal.ts RETENTION) ─────────
CREATE OR REPLACE FUNCTION apply_data_retention()
RETURNS JSON
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE a INT; b INT; c INT; d INT; e INT; f INT;
BEGIN
  -- Review links: 30 days after they expire
  DELETE FROM review_requests WHERE expires_at < now() - INTERVAL '30 days';
  GET DIAGNOSTICS a = ROW_COUNT;
  -- Name / phone on kitchen tickets: 90 days
  UPDATE kitchen_orders SET customer_name = NULL, customer_phone = NULL
  WHERE created_at < now() - INTERVAL '90 days' AND (customer_name IS NOT NULL OR customer_phone IS NOT NULL);
  GET DIAGNOSTICS b = ROW_COUNT;
  -- Guests with no visit for 3 years: loyalty profile deleted, orders unlinked
  UPDATE orders SET customer_id = NULL WHERE customer_id IN (
    SELECT id FROM customers WHERE last_visit_at < now() - INTERVAL '3 years');
  DELETE FROM customers WHERE last_visit_at < now() - INTERVAL '3 years';
  GET DIAGNOSTICS c = ROW_COUNT;
  -- Name / phone on orders and reviews: 3 years
  UPDATE orders SET customer_name = NULL, customer_phone = NULL
  WHERE created_at < now() - INTERVAL '3 years' AND (customer_name IS NOT NULL OR customer_phone IS NOT NULL);
  GET DIAGNOSTICS d = ROW_COUNT;
  UPDATE reviews SET customer_name = NULL, customer_phone = NULL, customer_email = NULL
  WHERE created_at < now() - INTERVAL '3 years' AND (customer_name IS NOT NULL OR customer_phone IS NOT NULL OR customer_email IS NOT NULL);
  -- Orders themselves (tax records): 8 years
  DELETE FROM kitchen_orders WHERE order_id IN (SELECT id FROM orders WHERE created_at < now() - INTERVAL '8 years');
  DELETE FROM orders WHERE created_at < now() - INTERVAL '8 years';
  GET DIAGNOSTICS e = ROW_COUNT;
  -- Closed privacy requests: 3 years (proof the request was handled)
  DELETE FROM privacy_requests WHERE status IN ('done', 'rejected') AND resolved_at < now() - INTERVAL '3 years';
  GET DIAGNOSTICS f = ROW_COUNT;
  RETURN json_build_object('review_links', a, 'tickets_anonymised', b, 'customers_deleted', c,
                           'orders_anonymised', d, 'orders_deleted', e, 'requests_deleted', f);
END $$;
REVOKE ALL ON FUNCTION apply_data_retention() FROM PUBLIC, anon, authenticated;

-- Run it every night at 02:30 UTC if pg_cron is enabled (Database → Extensions → pg_cron)
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    PERFORM cron.unschedule(jobid) FROM cron.job WHERE jobname = 'restos-data-retention';
    PERFORM cron.schedule('restos-data-retention', '30 2 * * *', 'SELECT apply_data_retention()');
  END IF;
END $$;

-- ── Close public read access to personal data ───────────────────────────────
-- The anon key ships in every page. These policies let anyone with it read every
-- restaurant's guest list and pending staff invitations. No anonymous screen needs them:
-- the QR order page never reads customers, invitations are read after sign-in.
DROP POLICY IF EXISTS "anon_read_customers" ON customers;
DROP POLICY IF EXISTS "anon_insert_customers" ON customers;
DROP POLICY IF EXISTS "anon_read_invites" ON invitations;

-- The QR order page marks its table occupied and opens a table session. Let anonymous
-- visitors change only those columns, not rename tables or move them between outlets.
REVOKE UPDATE ON restaurant_tables FROM anon;
GRANT UPDATE (status, occupied_since, current_order_id) ON restaurant_tables TO anon;
