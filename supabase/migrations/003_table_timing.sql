-- Migration 003: Table occupancy tracking + timing analytics

-- ─── kitchen_orders: record when food was served ──────────────────────────────
ALTER TABLE kitchen_orders ADD COLUMN IF NOT EXISTS served_at TIMESTAMPTZ;

-- ─── restaurant_tables: real-time occupancy ──────────────────────────────────
ALTER TABLE restaurant_tables
  ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'available'
    CHECK (status IN ('available', 'occupied', 'reserved', 'cleaning'));

ALTER TABLE restaurant_tables ADD COLUMN IF NOT EXISTS occupied_since TIMESTAMPTZ;
ALTER TABLE restaurant_tables ADD COLUMN IF NOT EXISTS current_order_id UUID REFERENCES orders(id) ON DELETE SET NULL;

-- ─── table_sessions: analytics history ───────────────────────────────────────
CREATE TABLE IF NOT EXISTS table_sessions (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  outlet_id        UUID NOT NULL REFERENCES outlets(id) ON DELETE CASCADE,
  table_id         UUID NOT NULL REFERENCES restaurant_tables(id) ON DELETE CASCADE,
  table_number     TEXT NOT NULL,
  order_id         UUID REFERENCES orders(id) ON DELETE SET NULL,
  order_number     TEXT,
  occupied_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  first_served_at  TIMESTAMPTZ,
  vacated_at       TIMESTAMPTZ,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─── RLS ─────────────────────────────────────────────────────────────────────
ALTER TABLE table_sessions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "auth_all" ON table_sessions
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- anon (QR orders) can insert new sessions and mark tables occupied/free
CREATE POLICY "anon_insert_sessions" ON table_sessions
  FOR INSERT TO anon WITH CHECK (true);

CREATE POLICY "anon_update_sessions" ON table_sessions
  FOR UPDATE TO anon USING (true) WITH CHECK (true);

-- anon can update restaurant_tables (to mark occupied/free from QR orders)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE tablename = 'restaurant_tables' AND policyname = 'anon_update_tables'
  ) THEN
    CREATE POLICY "anon_update_tables" ON restaurant_tables
      FOR UPDATE TO anon USING (true) WITH CHECK (true);
  END IF;
END $$;

-- anon can read outlets (needed for QR menu loading: table → outlet → org)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE tablename = 'outlets' AND policyname = 'anon_read_outlets'
  ) THEN
    CREATE POLICY "anon_read_outlets" ON outlets
      FOR SELECT TO anon USING (true);
  END IF;
END $$;

-- ─── Enable Realtime for restaurant_tables ────────────────────────────────────
ALTER PUBLICATION supabase_realtime ADD TABLE restaurant_tables;
