-- Add expiry_date column to ingredients table
ALTER TABLE ingredients ADD COLUMN IF NOT EXISTS expiry_date DATE;
