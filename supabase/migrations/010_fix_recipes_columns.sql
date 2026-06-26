-- Fix recipes table: serving_size should be TEXT (e.g. "2 plates"), target_portions should be nullable
ALTER TABLE recipes ALTER COLUMN serving_size TYPE TEXT USING serving_size::TEXT;
ALTER TABLE recipes ALTER COLUMN serving_size DROP NOT NULL;
ALTER TABLE recipes ALTER COLUMN target_portions DROP NOT NULL;
