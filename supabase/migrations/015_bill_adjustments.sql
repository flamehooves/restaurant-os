-- Migration 015: Voids, cancellations and bill adjustments
-- Run in Supabase SQL Editor
--
-- • order_items can be voided (status = 'void') with a reason — the row stays for the audit trail
-- • kitchen_order_items link back to their order_items row and can be voided too
-- • orders can be cancelled (status = 'cancelled') and refunded (payment_status = 'refunded' | 'partially_refunded')
-- • order_adjustments is the audit log: who voided / cancelled / refunded what, when and why

-- ─── order_items: void support ──────────────────────────────────────────────
ALTER TABLE order_items ADD COLUMN IF NOT EXISTS status      TEXT NOT NULL DEFAULT 'active';
ALTER TABLE order_items ADD COLUMN IF NOT EXISTS void_reason TEXT;
ALTER TABLE order_items ADD COLUMN IF NOT EXISTS voided_at   TIMESTAMPTZ;
ALTER TABLE order_items ADD COLUMN IF NOT EXISTS voided_by   TEXT;
ALTER TABLE order_items ADD COLUMN IF NOT EXISTS created_at  TIMESTAMPTZ DEFAULT NOW();

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'order_items_status_check') THEN
    ALTER TABLE order_items ADD CONSTRAINT order_items_status_check CHECK (status IN ('active', 'void'));
  END IF;
END $$;

-- ─── kitchen_order_items: link to the bill line + void flag ──────────────────
ALTER TABLE kitchen_order_items ADD COLUMN IF NOT EXISTS order_item_id UUID REFERENCES order_items(id) ON DELETE SET NULL;
ALTER TABLE kitchen_order_items ADD COLUMN IF NOT EXISTS is_void      BOOLEAN NOT NULL DEFAULT false;
CREATE INDEX IF NOT EXISTS kitchen_order_items_order_item ON kitchen_order_items (order_item_id);

-- ─── orders: cancellation + refund bookkeeping ───────────────────────────────
ALTER TABLE orders ADD COLUMN IF NOT EXISTS cancel_reason   TEXT;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS cancelled_at    TIMESTAMPTZ;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS cancelled_by    TEXT;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS refunded_amount NUMERIC(10,2) NOT NULL DEFAULT 0;

-- ─── Audit log ───────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS order_adjustments (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id       UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  outlet_id      UUID REFERENCES outlets(id) ON DELETE CASCADE,
  kind           TEXT NOT NULL CHECK (kind IN ('void_item', 'cancel_order', 'refund')),
  item_name      TEXT,
  quantity       INT,
  amount         NUMERIC(10,2) NOT NULL DEFAULT 0,  -- value removed from the bill (pre-tax) or refunded
  reason         TEXT NOT NULL,
  note           TEXT,
  kitchen_stage  TEXT,     -- new / preparing / ready / served at the time of the void
  refund_method  TEXT,     -- cash / card / upi … for refunds
  staff_name     TEXT,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS order_adjustments_order  ON order_adjustments (order_id);
CREATE INDEX IF NOT EXISTS order_adjustments_outlet ON order_adjustments (outlet_id, created_at DESC);

ALTER TABLE order_adjustments ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "auth_all" ON order_adjustments;
CREATE POLICY "auth_all" ON order_adjustments FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- Realtime: kitchen screens need item voids, the POS needs kitchen status changes
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename = 'kitchen_orders') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE kitchen_orders;
  END IF;
END $$;
