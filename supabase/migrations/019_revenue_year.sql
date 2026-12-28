-- Migration 019: revenue for today / this month / this year on the dashboard,
-- with the year either the calendar year or a financial year (India: April to March).
-- Run in the Supabase SQL Editor after 015 (uses orders.refunded_amount).

-- 1 = calendar year (Jan to Dec), 4 = financial year starting in April
ALTER TABLE organizations ADD COLUMN IF NOT EXISTS fy_start_month INT NOT NULL DEFAULT 1;
DO $$ BEGIN
  ALTER TABLE organizations ADD CONSTRAINT organizations_fy_start_month_check
    CHECK (fy_start_month BETWEEN 1 AND 12);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Sums paid bills (less refunds) since three start times the browser passes in its own
-- time zone. Summed in the database so a busy year is not cut off at 1000 rows.
CREATE OR REPLACE FUNCTION revenue_totals(
  p_outlet_id UUID, p_today TIMESTAMPTZ, p_month TIMESTAMPTZ, p_year TIMESTAMPTZ
) RETURNS JSON
LANGUAGE sql STABLE AS $$
  WITH o AS (
    SELECT created_at, total - COALESCE(refunded_amount, 0) AS amount
    FROM orders
    WHERE outlet_id = p_outlet_id
      AND created_at >= LEAST(p_today, p_month, p_year)
      AND status NOT IN ('draft', 'cancelled')
      AND payment_status IN ('paid', 'partially_refunded', 'refunded')
  )
  SELECT json_build_object(
    'today',        COALESCE(SUM(amount) FILTER (WHERE created_at >= p_today), 0),
    'today_orders', COUNT(*)             FILTER (WHERE created_at >= p_today),
    'month',        COALESCE(SUM(amount) FILTER (WHERE created_at >= p_month), 0),
    'month_orders', COUNT(*)             FILTER (WHERE created_at >= p_month),
    'year',         COALESCE(SUM(amount) FILTER (WHERE created_at >= p_year), 0),
    'year_orders',  COUNT(*)             FILTER (WHERE created_at >= p_year)
  ) FROM o;
$$;

GRANT EXECUTE ON FUNCTION revenue_totals(UUID, TIMESTAMPTZ, TIMESTAMPTZ, TIMESTAMPTZ) TO authenticated;
