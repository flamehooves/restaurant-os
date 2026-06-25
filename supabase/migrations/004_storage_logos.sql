-- Migration 004: Supabase Storage bucket for restaurant logos
-- Run this in Supabase SQL Editor

-- Create logos storage bucket (public so logo URLs work without auth)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'logos',
  'logos',
  true,
  2097152,  -- 2 MB
  ARRAY['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/gif']
)
ON CONFLICT (id) DO NOTHING;

-- Allow authenticated users to upload/update their org's logo
CREATE POLICY "auth_upload_logos" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'logos');

CREATE POLICY "auth_update_logos" ON storage.objects
  FOR UPDATE TO authenticated
  USING (bucket_id = 'logos');

-- Allow everyone to read logos (they are public links)
CREATE POLICY "public_read_logos" ON storage.objects
  FOR SELECT TO public
  USING (bucket_id = 'logos');
