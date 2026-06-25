-- Migration 005: Supabase Storage bucket for menu item images
-- Run in Supabase SQL Editor

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'menu-images',
  'menu-images',
  true,
  5242880,  -- 5 MB
  ARRAY['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/gif']
)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "auth_upload_menu_images" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'menu-images');

CREATE POLICY "auth_update_menu_images" ON storage.objects
  FOR UPDATE TO authenticated
  USING (bucket_id = 'menu-images');

CREATE POLICY "public_read_menu_images" ON storage.objects
  FOR SELECT TO public
  USING (bucket_id = 'menu-images');
