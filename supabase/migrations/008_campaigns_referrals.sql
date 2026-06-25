-- Migration 008: Campaigns + Referral Events
-- Run in Supabase SQL Editor

-- ─── Campaigns ───────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS campaigns (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  name            TEXT NOT NULL,
  type            TEXT NOT NULL DEFAULT 'promo_code',  -- promo_code | day_wise | influencer
  status          TEXT NOT NULL DEFAULT 'draft',       -- draft | active | paused | ended
  description     TEXT,
  promo_code      TEXT,                                -- unique code (promo_code + influencer types)
  discount_type   TEXT NOT NULL DEFAULT 'percentage',  -- percentage | fixed
  discount_value  NUMERIC(10,2) NOT NULL DEFAULT 0,
  min_order_value NUMERIC(10,2) NOT NULL DEFAULT 0,
  max_uses        INT,                                 -- NULL = unlimited
  current_uses    INT NOT NULL DEFAULT 0,
  budget          NUMERIC(10,2),                       -- total budget (NULL = unlimited)
  spent           NUMERIC(10,2) NOT NULL DEFAULT 0,
  target_audience TEXT NOT NULL DEFAULT 'all',         -- all | new | returning | tier_gold | tier_platinum
  start_date      DATE,
  end_date        DATE,
  days_of_week    INT[],                               -- day_wise: 0=Sun … 6=Sat
  influencer_name TEXT,
  notes           TEXT,
  created_by      UUID REFERENCES staff(id) ON DELETE SET NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS campaigns_org ON campaigns (organization_id);
CREATE UNIQUE INDEX IF NOT EXISTS campaigns_promo_code_org
  ON campaigns (organization_id, promo_code)
  WHERE promo_code IS NOT NULL;

ALTER TABLE campaigns ENABLE ROW LEVEL SECURITY;
CREATE POLICY "auth_all" ON campaigns FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- ─── Referral Events ─────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS referral_events (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id     UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  referrer_id         UUID NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  referred_id         UUID REFERENCES customers(id) ON DELETE SET NULL,
  referral_code       TEXT NOT NULL,
  status              TEXT NOT NULL DEFAULT 'pending',  -- pending | completed | expired
  referrer_bonus_pts  INT NOT NULL DEFAULT 0,
  referred_bonus_pts  INT NOT NULL DEFAULT 0,
  order_id            UUID REFERENCES orders(id) ON DELETE SET NULL,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at        TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS referral_events_org      ON referral_events (organization_id);
CREATE INDEX IF NOT EXISTS referral_events_referrer ON referral_events (referrer_id);
CREATE INDEX IF NOT EXISTS referral_events_code     ON referral_events (referral_code);

ALTER TABLE referral_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "auth_all" ON referral_events FOR ALL TO authenticated USING (true) WITH CHECK (true);
