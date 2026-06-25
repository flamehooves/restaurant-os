-- Migration 007: Ingredients inventory + Recipe management
-- Run in Supabase SQL Editor

-- ─── Ingredients ────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS ingredients (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  outlet_id        UUID NOT NULL REFERENCES outlets(id) ON DELETE CASCADE,
  organization_id  UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  name             TEXT NOT NULL,
  category         TEXT NOT NULL DEFAULT 'other',   -- produce, dairy, meat, dry-goods, beverages, spices, other
  unit             TEXT NOT NULL DEFAULT 'kg',       -- kg, g, litres, ml, pieces, portions, packets
  current_stock    NUMERIC(12,3) NOT NULL DEFAULT 0,
  min_stock        NUMERIC(12,3) NOT NULL DEFAULT 0, -- reorder point
  cost_per_unit    NUMERIC(10,2) NOT NULL DEFAULT 0,
  supplier         TEXT,
  notes            TEXT,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS ingredients_outlet ON ingredients (outlet_id);

ALTER TABLE ingredients ENABLE ROW LEVEL SECURITY;
CREATE POLICY "auth_all" ON ingredients FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- ─── Recipes ────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS recipes (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id  UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  menu_item_id     UUID REFERENCES menu_items(id) ON DELETE SET NULL,
  name             TEXT NOT NULL,
  description      TEXT,
  instructions     TEXT,               -- step-by-step cooking notes
  serving_size     INT NOT NULL DEFAULT 1,
  target_portions  INT NOT NULL DEFAULT 0,  -- daily target (0 = no target)
  visibility       TEXT NOT NULL DEFAULT 'admin',  -- 'admin' | 'all' | 'specific'
  is_active        BOOLEAN NOT NULL DEFAULT true,
  created_by       UUID REFERENCES staff(id) ON DELETE SET NULL,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS recipes_org ON recipes (organization_id);

ALTER TABLE recipes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "auth_all" ON recipes FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- ─── Recipe Ingredients ──────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS recipe_ingredients (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  recipe_id             UUID NOT NULL REFERENCES recipes(id) ON DELETE CASCADE,
  ingredient_id         UUID NOT NULL REFERENCES ingredients(id) ON DELETE CASCADE,
  quantity_per_portion  NUMERIC(12,4) NOT NULL,
  unit                  TEXT NOT NULL,
  notes                 TEXT
);

CREATE INDEX IF NOT EXISTS recipe_ingredients_recipe ON recipe_ingredients (recipe_id);
CREATE INDEX IF NOT EXISTS recipe_ingredients_ingredient ON recipe_ingredients (ingredient_id);

ALTER TABLE recipe_ingredients ENABLE ROW LEVEL SECURITY;
CREATE POLICY "auth_all" ON recipe_ingredients FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- ─── Recipe Staff Access (for visibility = 'specific') ───────────────────────
CREATE TABLE IF NOT EXISTS recipe_staff_access (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  recipe_id  UUID NOT NULL REFERENCES recipes(id) ON DELETE CASCADE,
  staff_id   UUID NOT NULL REFERENCES staff(id) ON DELETE CASCADE,
  UNIQUE (recipe_id, staff_id)
);

ALTER TABLE recipe_staff_access ENABLE ROW LEVEL SECURITY;
CREATE POLICY "auth_all" ON recipe_staff_access FOR ALL TO authenticated USING (true) WITH CHECK (true);
