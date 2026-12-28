-- Migration 018: stock batches (lots) with their own expiry dates, shelf life per
-- ingredient, and expired stock written off into waste_logs.
-- Run in the Supabase SQL Editor after 017.
--
-- How it fits together
--  * Every delivery is a batch: lot number, quantity, received date, expiry date.
--    receive_stock() adds one; its expiry defaults to received date + the
--    ingredient's shelf_life_days (meat 2, milk 3 in the fridge...).
--  * ingredients.current_stock stays the total, so recipes, "can make" and the tea
--    counter's deduct_stock_for_order() keep working unchanged.
--  * When current_stock goes down any other way (a sale, a manual minus), the
--    trigger takes it out of the open batches that expire first (FIFO by expiry).
--    When it goes up without receive_stock() (a manual plus), the trigger records
--    it as a batch dated today.
--  * ingredients.expiry_date is kept equal to the earliest expiry among open
--    batches, so the existing badges and Near expiry filter use the batch dates.
--  * write_off_batch() empties a batch, lowers stock and logs it in waste_logs with
--    the cost and how many days it sat on the shelf.

ALTER TABLE ingredients ADD COLUMN IF NOT EXISTS shelf_life_days INT
  CHECK (shelf_life_days IS NULL OR shelf_life_days >= 0);

ALTER TABLE waste_logs ADD COLUMN IF NOT EXISTS ingredient_id UUID REFERENCES ingredients(id) ON DELETE SET NULL;
ALTER TABLE waste_logs ADD COLUMN IF NOT EXISTS batch_id UUID;
ALTER TABLE waste_logs ADD COLUMN IF NOT EXISTS days_on_shelf INT;

CREATE TABLE IF NOT EXISTS ingredient_batches (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id   UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  outlet_id         UUID NOT NULL REFERENCES outlets(id) ON DELETE CASCADE,
  ingredient_id     UUID NOT NULL REFERENCES ingredients(id) ON DELETE CASCADE,
  lot_number        TEXT NOT NULL,
  quantity_received NUMERIC(12,3) NOT NULL CHECK (quantity_received >= 0),
  quantity_left     NUMERIC(12,3) NOT NULL CHECK (quantity_left >= 0),
  cost_per_unit     NUMERIC(10,2) NOT NULL DEFAULT 0,
  supplier          TEXT,
  received_on       DATE NOT NULL DEFAULT CURRENT_DATE,
  expires_on        DATE,
  status            TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'used', 'written_off')),
  written_off_at    TIMESTAMPTZ,
  notes             TEXT,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS ingredient_batches_open ON ingredient_batches (ingredient_id, status, expires_on);
CREATE INDEX IF NOT EXISTS ingredient_batches_outlet ON ingredient_batches (outlet_id, status, expires_on);

ALTER TABLE ingredient_batches ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "auth_all" ON ingredient_batches;
CREATE POLICY "auth_all" ON ingredient_batches FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- ─── Keep ingredients.expiry_date = earliest open batch ─────────────────────────

CREATE OR REPLACE FUNCTION refresh_ingredient_expiry(p_ingredient_id UUID) RETURNS VOID
LANGUAGE sql SECURITY INVOKER SET search_path = public AS $$
  UPDATE ingredients i
  SET expiry_date = (
    SELECT MIN(b.expires_on) FROM ingredient_batches b
    WHERE b.ingredient_id = p_ingredient_id AND b.status = 'open' AND b.quantity_left > 0
  )
  WHERE i.id = p_ingredient_id;
$$;

CREATE OR REPLACE FUNCTION trg_batches_refresh_expiry() RETURNS TRIGGER
LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
BEGIN
  PERFORM refresh_ingredient_expiry(COALESCE(NEW.ingredient_id, OLD.ingredient_id));
  RETURN NULL;
END $$;

DROP TRIGGER IF EXISTS batches_refresh_expiry ON ingredient_batches;
CREATE TRIGGER batches_refresh_expiry
  AFTER INSERT OR UPDATE OR DELETE ON ingredient_batches
  FOR EACH ROW EXECUTE FUNCTION trg_batches_refresh_expiry();

-- ─── Stock changes made outside receive_stock / write_off_batch ─────────────────

CREATE OR REPLACE FUNCTION trg_ingredient_stock_batches() RETURNS TRIGGER
LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE
  delta     NUMERIC;
  remaining NUMERIC;
  take      NUMERIC;
  b         RECORD;
BEGIN
  -- receive_stock / write_off_batch move the batch themselves
  IF COALESCE(current_setting('restos.skip_batch_sync', true), '') = 'on' THEN
    RETURN NULL;
  END IF;

  IF TG_OP = 'INSERT' THEN
    delta := NEW.current_stock;
  ELSE
    delta := NEW.current_stock - OLD.current_stock;
  END IF;
  IF delta = 0 THEN RETURN NULL; END IF;

  IF delta > 0 THEN
    INSERT INTO ingredient_batches (organization_id, outlet_id, ingredient_id, lot_number,
      quantity_received, quantity_left, cost_per_unit, supplier, received_on, expires_on, notes)
    VALUES (NEW.organization_id, NEW.outlet_id, NEW.id,
      CASE WHEN TG_OP = 'INSERT' THEN 'OPENING' ELSE 'ADJ-' || to_char(NOW(), 'YYMMDD') END,
      delta, delta, NEW.cost_per_unit, NEW.supplier, CURRENT_DATE,
      CASE
        WHEN TG_OP = 'INSERT' AND NEW.expiry_date IS NOT NULL THEN NEW.expiry_date
        WHEN NEW.shelf_life_days IS NOT NULL THEN CURRENT_DATE + NEW.shelf_life_days
      END,
      CASE WHEN TG_OP = 'INSERT' THEN 'Opening stock' ELSE 'Added by a stock adjustment' END);
    RETURN NULL;
  END IF;

  -- Stock went down: use up the batches that expire first
  remaining := -delta;
  FOR b IN
    SELECT id, quantity_left FROM ingredient_batches
    WHERE ingredient_id = NEW.id AND status = 'open' AND quantity_left > 0
    ORDER BY expires_on NULLS LAST, received_on, created_at
    FOR UPDATE
  LOOP
    EXIT WHEN remaining <= 0;
    take := LEAST(remaining, b.quantity_left);
    UPDATE ingredient_batches
    SET quantity_left = quantity_left - take,
        status = CASE WHEN quantity_left - take <= 0 THEN 'used' ELSE status END
    WHERE id = b.id;
    remaining := remaining - take;
  END LOOP;
  RETURN NULL;
END $$;

DROP TRIGGER IF EXISTS ingredient_stock_batches ON ingredients;
CREATE TRIGGER ingredient_stock_batches
  AFTER INSERT OR UPDATE OF current_stock ON ingredients
  FOR EACH ROW EXECUTE FUNCTION trg_ingredient_stock_batches();

-- ─── Receive a delivery as a batch ──────────────────────────────────────────────

CREATE OR REPLACE FUNCTION receive_stock(
  p_ingredient_id UUID,
  p_quantity      NUMERIC,
  p_lot_number    TEXT,
  p_received_on   DATE DEFAULT CURRENT_DATE,
  p_expires_on    DATE DEFAULT NULL,
  p_cost_per_unit NUMERIC DEFAULT NULL,
  p_supplier      TEXT DEFAULT NULL,
  p_notes         TEXT DEFAULT NULL
) RETURNS UUID
LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE
  ing ingredients%ROWTYPE;
  new_id UUID;
BEGIN
  IF p_quantity IS NULL OR p_quantity <= 0 THEN RAISE EXCEPTION 'Quantity must be more than 0'; END IF;
  SELECT * INTO ing FROM ingredients WHERE id = p_ingredient_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Ingredient not found'; END IF;

  INSERT INTO ingredient_batches (organization_id, outlet_id, ingredient_id, lot_number,
    quantity_received, quantity_left, cost_per_unit, supplier, received_on, expires_on, notes)
  VALUES (ing.organization_id, ing.outlet_id, ing.id,
    COALESCE(NULLIF(TRIM(p_lot_number), ''), 'LOT-' || to_char(NOW(), 'YYMMDD-HH24MI')),
    p_quantity, p_quantity, COALESCE(p_cost_per_unit, ing.cost_per_unit),
    COALESCE(NULLIF(TRIM(p_supplier), ''), ing.supplier),
    COALESCE(p_received_on, CURRENT_DATE),
    COALESCE(p_expires_on, CASE WHEN ing.shelf_life_days IS NOT NULL
      THEN COALESCE(p_received_on, CURRENT_DATE) + ing.shelf_life_days END),
    NULLIF(TRIM(p_notes), ''))
  RETURNING id INTO new_id;

  PERFORM set_config('restos.skip_batch_sync', 'on', true);
  UPDATE ingredients
  SET current_stock = current_stock + p_quantity,
      cost_per_unit = COALESCE(NULLIF(p_cost_per_unit, 0), cost_per_unit),
      updated_at = NOW()
  WHERE id = ing.id;
  PERFORM set_config('restos.skip_batch_sync', 'off', true);
  RETURN new_id;
END $$;

-- ─── Write off a batch (expired, spoiled) into the waste log ────────────────────

CREATE OR REPLACE FUNCTION write_off_batch(
  p_batch_id   UUID,
  p_reason     TEXT DEFAULT 'Expired',
  p_staff_id   UUID DEFAULT NULL,
  p_staff_name TEXT DEFAULT ''
) RETURNS NUMERIC
LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE
  b   ingredient_batches%ROWTYPE;
  ing ingredients%ROWTYPE;
  qty NUMERIC;
  value NUMERIC;
BEGIN
  SELECT * INTO b FROM ingredient_batches WHERE id = p_batch_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Batch not found'; END IF;
  qty := b.quantity_left;
  IF b.status <> 'open' OR qty <= 0 THEN RETURN 0; END IF;
  SELECT * INTO ing FROM ingredients WHERE id = b.ingredient_id FOR UPDATE;
  value := ROUND(qty * COALESCE(NULLIF(b.cost_per_unit, 0), ing.cost_per_unit), 2);

  UPDATE ingredient_batches
  SET quantity_left = 0, status = 'written_off', written_off_at = NOW()
  WHERE id = b.id;

  PERFORM set_config('restos.skip_batch_sync', 'on', true);
  UPDATE ingredients SET current_stock = GREATEST(0, current_stock - qty), updated_at = NOW() WHERE id = ing.id;
  PERFORM set_config('restos.skip_batch_sync', 'off', true);

  INSERT INTO waste_logs (outlet_id, staff_id, staff_name, item_name, quantity, unit, reason, cost, notes,
    ingredient_id, batch_id, days_on_shelf)
  VALUES (b.outlet_id, p_staff_id, COALESCE(p_staff_name, ''), ing.name, qty, ing.unit,
    COALESCE(NULLIF(p_reason, ''), 'Expired'), value, 'Lot ' || b.lot_number,
    ing.id, b.id, GREATEST(0, CURRENT_DATE - b.received_on));
  RETURN value;
END $$;

GRANT EXECUTE ON FUNCTION refresh_ingredient_expiry(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION receive_stock(UUID, NUMERIC, TEXT, DATE, DATE, NUMERIC, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION write_off_batch(UUID, TEXT, UUID, TEXT) TO authenticated;

-- ─── Opening batch for stock that already exists ────────────────────────────────

INSERT INTO ingredient_batches (organization_id, outlet_id, ingredient_id, lot_number,
  quantity_received, quantity_left, cost_per_unit, supplier, received_on, expires_on, notes)
SELECT i.organization_id, i.outlet_id, i.id, 'OPENING', i.current_stock, i.current_stock,
  i.cost_per_unit, i.supplier, CURRENT_DATE, i.expiry_date, 'Stock on hand when batches were turned on'
FROM ingredients i
WHERE i.current_stock > 0
  AND NOT EXISTS (SELECT 1 FROM ingredient_batches b WHERE b.ingredient_id = i.id);
