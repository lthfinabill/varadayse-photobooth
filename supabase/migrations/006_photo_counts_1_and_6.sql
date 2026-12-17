-- 006: Tambah opsi sesi 1 foto dan 6 foto
--  - frames.photo_count   : boleh 1, 3, 4, atau 6
--  - app_settings.enable_1_photo / enable_6_photo : aktif/nonaktif tiap pilihan di halaman "Choose your Option"
--  - frame bawaan 1 foto (satu foto besar) dan 6 foto (3 baris x 2 kolom, semua foto berbeda)

ALTER TABLE public.frames DROP CONSTRAINT IF EXISTS frames_photo_count_check;
ALTER TABLE public.frames
  ADD CONSTRAINT frames_photo_count_check CHECK (photo_count IN (1, 3, 4, 6));

ALTER TABLE public.app_settings
  ADD COLUMN IF NOT EXISTS enable_1_photo BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS enable_6_photo BOOLEAN NOT NULL DEFAULT TRUE;

-- Frame bawaan 1 foto
WITH new_frame AS (
  INSERT INTO public.frames (
    name, category, image_path, image_url, canvas_width, canvas_height,
    slot_count, photo_count, is_active, sort_order
  )
  SELECT
    'Varadayse Classic 1 Photo', '4R Strip', 'defaults/1-photo-classic-frame.png',
    '/assets/frames/1-photo-classic-frame.png', 1200, 1800, 1, 1, TRUE, 3
  WHERE NOT EXISTS (
    SELECT 1 FROM public.frames WHERE image_path = 'defaults/1-photo-classic-frame.png'
  )
  RETURNING id
)
INSERT INTO public.frame_slots (
  frame_id, slot_index, photo_index, x_percent, y_percent, width_percent, height_percent, aspect_ratio
)
SELECT id, 1, 1, 7.2000, 5.0000, 85.6000, 66.0000, '1:1'
FROM new_frame;

-- Frame bawaan 6 foto (urut per baris: kiri, kanan, kiri, kanan, kiri, kanan)
WITH new_frame AS (
  INSERT INTO public.frames (
    name, category, image_path, image_url, canvas_width, canvas_height,
    slot_count, photo_count, is_active, sort_order
  )
  SELECT
    'Varadayse Classic 6 Photo', '4R Strip', 'defaults/6-photo-classic-frame.png',
    '/assets/frames/6-photo-classic-frame.png', 1200, 1800, 6, 6, TRUE, 4
  WHERE NOT EXISTS (
    SELECT 1 FROM public.frames WHERE image_path = 'defaults/6-photo-classic-frame.png'
  )
  RETURNING id
)
INSERT INTO public.frame_slots (
  frame_id, slot_index, photo_index, x_percent, y_percent, width_percent, height_percent, aspect_ratio
)
SELECT id, v.slot_index, v.slot_index, v.x, v.y, 38.5000, 25.0000, '1:1'
FROM new_frame
CROSS JOIN (VALUES
  (1,  7.2000,  5.0000),
  (2, 54.3000,  5.0000),
  (3,  7.2000, 32.5000),
  (4, 54.3000, 32.5000),
  (5,  7.2000, 60.0000),
  (6, 54.3000, 60.0000)
) AS v(slot_index, x, y);

NOTIFY pgrst, 'reload schema';
