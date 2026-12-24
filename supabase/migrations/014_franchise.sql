-- Migration 014: Franchise module
-- Lifecycle: lead → interview/evaluation → agreement → onboarding → network monitoring
--            (sales, royalties, audits). Run in the Supabase SQL Editor.
-- All rows carry organization_id; is_demo marks sample data (Franchise → Load sample data).

-- ─── A. Leads / pipeline ───────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS franchise_leads (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id      UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  name                 TEXT NOT NULL,
  phone                TEXT,
  email                TEXT,
  city                 TEXT,
  state                TEXT,
  preferred_territory  TEXT,
  investment_capacity  NUMERIC(14,2),
  format               TEXT NOT NULL DEFAULT 'qsr'
                       CHECK (format IN ('kiosk','qsr','dine_in','cloud_kitchen')),
  experience           TEXT,
  source               TEXT NOT NULL DEFAULT 'website'
                       CHECK (source IN ('website','referral','expo','broker','social','other')),
  score                INT CHECK (score BETWEEN 0 AND 100),
  stage                TEXT NOT NULL DEFAULT 'enquiry'
                       CHECK (stage IN ('enquiry','qualified','interview','discovery','proposal','signed','onboarding','rejected','on_hold')),
  owner_name           TEXT,
  notes                TEXT,
  franchisee_id        UUID,  -- set when converted (FK added below)
  stage_changed_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  is_demo              BOOLEAN NOT NULL DEFAULT false,
  created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at           TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS franchise_lead_activities (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id  UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  lead_id          UUID NOT NULL REFERENCES franchise_leads(id) ON DELETE CASCADE,
  type             TEXT NOT NULL DEFAULT 'note'
                   CHECK (type IN ('note','call','email','meeting','stage_change')),
  body             TEXT NOT NULL,
  created_by       TEXT,
  is_demo          BOOLEAN NOT NULL DEFAULT false,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─── B. Interviews / evaluation scorecards ─────────────────────────────────────
CREATE TABLE IF NOT EXISTS franchise_interviews (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id   UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  lead_id           UUID NOT NULL REFERENCES franchise_leads(id) ON DELETE CASCADE,
  scheduled_at      TIMESTAMPTZ NOT NULL,
  interviewer       TEXT,
  mode              TEXT NOT NULL DEFAULT 'video' CHECK (mode IN ('in_person','video','phone')),
  status            TEXT NOT NULL DEFAULT 'scheduled'
                    CHECK (status IN ('scheduled','completed','cancelled','no_show')),
  score_financial   INT CHECK (score_financial BETWEEN 1 AND 5),
  score_experience  INT CHECK (score_experience BETWEEN 1 AND 5),
  score_market      INT CHECK (score_market BETWEEN 1 AND 5),
  score_commitment  INT CHECK (score_commitment BETWEEN 1 AND 5),
  score_culture     INT CHECK (score_culture BETWEEN 1 AND 5),
  recommendation    TEXT CHECK (recommendation IN ('proceed','hold','reject')),
  notes             TEXT,
  is_demo           BOOLEAN NOT NULL DEFAULT false,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─── Franchisees (signed partner / legal entity) ──────────────────────────────
CREATE TABLE IF NOT EXISTS franchisees (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id      UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  lead_id              UUID REFERENCES franchise_leads(id) ON DELETE SET NULL,
  legal_name           TEXT NOT NULL,
  contact_name         TEXT NOT NULL,
  phone                TEXT,
  email                TEXT,
  city                 TEXT,
  state                TEXT,
  gstin                TEXT,
  status               TEXT NOT NULL DEFAULT 'onboarding'
                       CHECK (status IN ('onboarding','active','suspended','terminated')),
  target_opening_date  DATE,
  notes                TEXT,
  is_demo              BOOLEAN NOT NULL DEFAULT false,
  created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at           TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DO $$ BEGIN
  ALTER TABLE franchise_leads
    ADD CONSTRAINT franchise_leads_franchisee_fk
    FOREIGN KEY (franchisee_id) REFERENCES franchisees(id) ON DELETE SET NULL;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ─── Locations (may link to a Restos outlet for live POS sales) ───────────────
CREATE TABLE IF NOT EXISTS franchise_locations (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id  UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  franchisee_id    UUID NOT NULL REFERENCES franchisees(id) ON DELETE CASCADE,
  outlet_id        UUID REFERENCES outlets(id) ON DELETE SET NULL,
  name             TEXT NOT NULL,
  address          TEXT,
  city             TEXT,
  state            TEXT,
  format           TEXT NOT NULL DEFAULT 'qsr'
                   CHECK (format IN ('kiosk','qsr','dine_in','cloud_kitchen')),
  status           TEXT NOT NULL DEFAULT 'planned'
                   CHECK (status IN ('planned','fit_out','open','temporarily_closed','closed')),
  opened_on        DATE,
  area_sqft        INT,
  seats            INT,
  is_demo          BOOLEAN NOT NULL DEFAULT false,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─── C. Agreements & fees ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS franchise_agreements (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id   UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  franchisee_id     UUID NOT NULL REFERENCES franchisees(id) ON DELETE CASCADE,
  location_id       UUID REFERENCES franchise_locations(id) ON DELETE SET NULL,
  agreement_number  TEXT,
  territory         TEXT,
  franchise_fee     NUMERIC(14,2) NOT NULL DEFAULT 0,
  fee_paid_amount   NUMERIC(14,2) NOT NULL DEFAULT 0,
  fee_status        TEXT NOT NULL DEFAULT 'pending'
                    CHECK (fee_status IN ('pending','partial','paid','waived')),
  royalty_pct       NUMERIC(5,2) NOT NULL DEFAULT 6,
  ad_fund_pct       NUMERIC(5,2) NOT NULL DEFAULT 2,
  security_deposit  NUMERIC(14,2) NOT NULL DEFAULT 0,
  term_years        INT NOT NULL DEFAULT 9 CHECK (term_years > 0),
  signed_on         DATE,
  start_date        DATE,
  expiry_date       DATE,
  renewal_status    TEXT NOT NULL DEFAULT 'active'
                    CHECK (renewal_status IN ('active','renewal_due','renewed','expired','terminated')),
  notes             TEXT,
  is_demo           BOOLEAN NOT NULL DEFAULT false,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─── D. Onboarding checklist (seeded from an app-side template) ───────────────
CREATE TABLE IF NOT EXISTS franchise_onboarding_tasks (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id  UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  franchisee_id    UUID NOT NULL REFERENCES franchisees(id) ON DELETE CASCADE,
  phase            TEXT NOT NULL
                   CHECK (phase IN ('legal','site','design','licences','equipment','staffing','menu','soft_launch','grand_opening')),
  title            TEXT NOT NULL,
  owner_name       TEXT,
  due_date         DATE,
  status           TEXT NOT NULL DEFAULT 'todo'
                   CHECK (status IN ('todo','in_progress','done','blocked')),
  sort_order       INT NOT NULL DEFAULT 0,
  completed_at     TIMESTAMPTZ,
  notes            TEXT,
  is_demo          BOOLEAN NOT NULL DEFAULT false,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─── E. Self-reported monthly sales (linked outlets use real orders instead) ──
CREATE TABLE IF NOT EXISTS franchise_sales_reports (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id  UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  location_id      UUID NOT NULL REFERENCES franchise_locations(id) ON DELETE CASCADE,
  period_month     DATE NOT NULL,  -- first day of the month
  gross_sales      NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (gross_sales >= 0),
  orders_count     INT NOT NULL DEFAULT 0 CHECK (orders_count >= 0),
  notes            TEXT,
  is_demo          BOOLEAN NOT NULL DEFAULT false,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (location_id, period_month)
);

-- ─── F. Royalty invoices ──────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS franchise_royalty_invoices (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id  UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  franchisee_id    UUID NOT NULL REFERENCES franchisees(id) ON DELETE CASCADE,
  location_id      UUID NOT NULL REFERENCES franchise_locations(id) ON DELETE CASCADE,
  invoice_number   TEXT NOT NULL,
  period_month     DATE NOT NULL,
  gross_sales      NUMERIC(14,2) NOT NULL DEFAULT 0,
  royalty_pct      NUMERIC(5,2) NOT NULL DEFAULT 0,
  royalty_amount   NUMERIC(14,2) NOT NULL DEFAULT 0,
  ad_fund_pct      NUMERIC(5,2) NOT NULL DEFAULT 0,
  ad_fund_amount   NUMERIC(14,2) NOT NULL DEFAULT 0,
  gst_pct          NUMERIC(5,2) NOT NULL DEFAULT 18,
  gst_amount       NUMERIC(14,2) NOT NULL DEFAULT 0,
  total_amount     NUMERIC(14,2) NOT NULL DEFAULT 0,
  paid_amount      NUMERIC(14,2) NOT NULL DEFAULT 0,
  status           TEXT NOT NULL DEFAULT 'draft'
                   CHECK (status IN ('draft','sent','paid','overdue','void')),
  issued_on        DATE,
  due_date         DATE,
  paid_on          DATE,
  notes            TEXT,
  is_demo          BOOLEAN NOT NULL DEFAULT false,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (location_id, period_month)
);

-- ─── G. Audits ────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS franchise_audits (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id      UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  location_id          UUID NOT NULL REFERENCES franchise_locations(id) ON DELETE CASCADE,
  audit_date           DATE NOT NULL,
  auditor              TEXT,
  audit_type           TEXT NOT NULL DEFAULT 'scheduled'
                       CHECK (audit_type IN ('scheduled','surprise','follow_up')),
  score_food_safety    INT NOT NULL CHECK (score_food_safety BETWEEN 0 AND 100),
  score_brand          INT NOT NULL CHECK (score_brand BETWEEN 0 AND 100),
  score_cleanliness    INT NOT NULL CHECK (score_cleanliness BETWEEN 0 AND 100),
  score_customer       INT NOT NULL CHECK (score_customer BETWEEN 0 AND 100),
  overall_score        NUMERIC(5,2) NOT NULL,
  result               TEXT NOT NULL CHECK (result IN ('pass','conditional','fail')),
  issues               TEXT,
  corrective_actions   TEXT,
  action_status        TEXT NOT NULL DEFAULT 'none'
                       CHECK (action_status IN ('none','open','closed')),
  follow_up_date       DATE,
  is_demo              BOOLEAN NOT NULL DEFAULT false,
  created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─── Indexes ──────────────────────────────────────────────────────────────────
CREATE INDEX IF NOT EXISTS franchise_leads_org        ON franchise_leads (organization_id);
CREATE INDEX IF NOT EXISTS franchise_leads_franchisee ON franchise_leads (franchisee_id);
CREATE INDEX IF NOT EXISTS franchise_lead_act_org     ON franchise_lead_activities (organization_id);
CREATE INDEX IF NOT EXISTS franchise_lead_act_lead    ON franchise_lead_activities (lead_id);
CREATE INDEX IF NOT EXISTS franchise_interviews_org   ON franchise_interviews (organization_id);
CREATE INDEX IF NOT EXISTS franchise_interviews_lead  ON franchise_interviews (lead_id);
CREATE INDEX IF NOT EXISTS franchisees_org            ON franchisees (organization_id);
CREATE INDEX IF NOT EXISTS franchisees_lead           ON franchisees (lead_id);
CREATE INDEX IF NOT EXISTS franchise_locations_org    ON franchise_locations (organization_id);
CREATE INDEX IF NOT EXISTS franchise_locations_fr     ON franchise_locations (franchisee_id);
CREATE INDEX IF NOT EXISTS franchise_locations_outlet ON franchise_locations (outlet_id);
CREATE INDEX IF NOT EXISTS franchise_agreements_org   ON franchise_agreements (organization_id);
CREATE INDEX IF NOT EXISTS franchise_agreements_fr    ON franchise_agreements (franchisee_id);
CREATE INDEX IF NOT EXISTS franchise_agreements_loc   ON franchise_agreements (location_id);
CREATE INDEX IF NOT EXISTS franchise_tasks_org        ON franchise_onboarding_tasks (organization_id);
CREATE INDEX IF NOT EXISTS franchise_tasks_fr         ON franchise_onboarding_tasks (franchisee_id);
CREATE INDEX IF NOT EXISTS franchise_sales_org        ON franchise_sales_reports (organization_id);
CREATE INDEX IF NOT EXISTS franchise_sales_loc        ON franchise_sales_reports (location_id);
CREATE INDEX IF NOT EXISTS franchise_invoices_org     ON franchise_royalty_invoices (organization_id);
CREATE INDEX IF NOT EXISTS franchise_invoices_fr      ON franchise_royalty_invoices (franchisee_id);
CREATE INDEX IF NOT EXISTS franchise_invoices_loc     ON franchise_royalty_invoices (location_id);
CREATE INDEX IF NOT EXISTS franchise_audits_org       ON franchise_audits (organization_id);
CREATE INDEX IF NOT EXISTS franchise_audits_loc       ON franchise_audits (location_id);

-- ─── RLS (same permissive single-tenant policy as the rest of the schema) ────
ALTER TABLE franchise_leads             ENABLE ROW LEVEL SECURITY;
ALTER TABLE franchise_lead_activities   ENABLE ROW LEVEL SECURITY;
ALTER TABLE franchise_interviews        ENABLE ROW LEVEL SECURITY;
ALTER TABLE franchisees                 ENABLE ROW LEVEL SECURITY;
ALTER TABLE franchise_locations         ENABLE ROW LEVEL SECURITY;
ALTER TABLE franchise_agreements        ENABLE ROW LEVEL SECURITY;
ALTER TABLE franchise_onboarding_tasks  ENABLE ROW LEVEL SECURITY;
ALTER TABLE franchise_sales_reports     ENABLE ROW LEVEL SECURITY;
ALTER TABLE franchise_royalty_invoices  ENABLE ROW LEVEL SECURITY;
ALTER TABLE franchise_audits            ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "auth_all" ON franchise_leads;
DROP POLICY IF EXISTS "auth_all" ON franchise_lead_activities;
DROP POLICY IF EXISTS "auth_all" ON franchise_interviews;
DROP POLICY IF EXISTS "auth_all" ON franchisees;
DROP POLICY IF EXISTS "auth_all" ON franchise_locations;
DROP POLICY IF EXISTS "auth_all" ON franchise_agreements;
DROP POLICY IF EXISTS "auth_all" ON franchise_onboarding_tasks;
DROP POLICY IF EXISTS "auth_all" ON franchise_sales_reports;
DROP POLICY IF EXISTS "auth_all" ON franchise_royalty_invoices;
DROP POLICY IF EXISTS "auth_all" ON franchise_audits;

CREATE POLICY "auth_all" ON franchise_leads             FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "auth_all" ON franchise_lead_activities   FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "auth_all" ON franchise_interviews        FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "auth_all" ON franchisees                 FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "auth_all" ON franchise_locations         FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "auth_all" ON franchise_agreements        FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "auth_all" ON franchise_onboarding_tasks  FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "auth_all" ON franchise_sales_reports     FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "auth_all" ON franchise_royalty_invoices  FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "auth_all" ON franchise_audits            FOR ALL TO authenticated USING (true) WITH CHECK (true);
