-- Migration 012: Per-item "ready" tracking on the Kitchen Display
-- Run in Supabase SQL Editor

ALTER TABLE kitchen_order_items ADD COLUMN IF NOT EXISTS is_ready BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE kitchen_order_items ADD COLUMN IF NOT EXISTS ready_at TIMESTAMPTZ;

-- Realtime UPDATE payloads need the full row so other kitchen screens can sync
ALTER TABLE kitchen_order_items REPLICA IDENTITY FULL;
