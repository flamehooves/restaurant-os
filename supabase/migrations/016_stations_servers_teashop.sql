-- Migration 016: Prep stations, servers (waiters), tea-shop mode, TV display
-- Run in Supabase SQL Editor

-- ─── Business type: full restaurant or a simple tea shop / counter ─────────
ALTER TABLE organizations ADD COLUMN IF NOT EXISTS business_type TEXT NOT NULL DEFAULT 'restaurant';
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'organizations_business_type_check') THEN
    ALTER TABLE organizations ADD CONSTRAINT organizations_business_type_check
      CHECK (business_type IN ('restaurant', 'tea_shop'));
  END IF;
END $$;
-- When a station marks an item done: 'ready' (restaurant: goes to the pass) or 'served' (tea shop: handed out)
ALTER TABLE organizations ADD COLUMN IF NOT EXISTS station_done_action TEXT NOT NULL DEFAULT 'ready';

-- ─── Prep stations ───────────────────────────────────────────────────────────
-- A menu item is made at one station (e.g. "Tea", "Dosa", "Grill"). NULL = no prep (biscuits, bottled water)
ALTER TABLE menu_items ADD COLUMN IF NOT EXISTS station TEXT;
-- Copied onto each kitchen line when the order is sent, so station screens can filter
ALTER TABLE kitchen_order_items ADD COLUMN IF NOT EXISTS station TEXT;
CREATE INDEX IF NOT EXISTS kitchen_order_items_station ON kitchen_order_items (station) WHERE is_ready = false;

-- ─── Servers (waiters) ───────────────────────────────────────────────────────
-- Staff role 'server' (and 'station' for the tea master / station cook) are plain values of staff.role
ALTER TABLE orders ADD COLUMN IF NOT EXISTS server_id   UUID REFERENCES staff(id) ON DELETE SET NULL;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS server_name TEXT;
ALTER TABLE staff  ADD COLUMN IF NOT EXISTS station     TEXT;  -- default station for 'station' staff

-- ─── Bill / token number shown on the TV display ─────────────────────────────
ALTER TABLE kitchen_orders ADD COLUMN IF NOT EXISTS token_number INT;

-- Realtime for station screens + TV
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename = 'kitchen_order_items') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE kitchen_order_items;
  END IF;
END $$;

-- Tag every new kitchen line with its menu item's station (works for POS, QR, waiter app alike)
CREATE OR REPLACE FUNCTION set_kitchen_item_station() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.station IS NULL THEN
    SELECT mi.station INTO NEW.station
    FROM kitchen_orders ko
    JOIN outlets o     ON o.id = ko.outlet_id
    JOIN menu_items mi ON mi.organization_id = o.organization_id AND lower(mi.name) = lower(NEW.name)
    WHERE ko.id = NEW.kitchen_order_id
    LIMIT 1;
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS kitchen_item_station ON kitchen_order_items;
CREATE TRIGGER kitchen_item_station BEFORE INSERT ON kitchen_order_items
  FOR EACH ROW EXECUTE FUNCTION set_kitchen_item_station();
