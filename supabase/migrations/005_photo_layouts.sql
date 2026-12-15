-- 005: Pilihan sesi 3 foto / 4 foto
--  - frames.photo_count        : frame ini dirancang untuk 3 atau 4 foto
--  - frame_slots.photo_index   : foto ke berapa yang mengisi slot (frame 3 foto punya 6 slot: kolom kiri dan kanan memakai foto yang sama)
--  - app_settings.enable_*     : aktif/nonaktif tiap pilihan di halaman "Choose your Option"

ALTER TABLE public.frames
  ADD COLUMN IF NOT EXISTS photo_count SMALLINT NOT NULL DEFAULT 4;

ALTER TABLE public.frames DROP CONSTRAINT IF EXISTS frames_photo_count_check;
ALTER TABLE public.frames
  ADD CONSTRAINT frames_photo_count_check CHECK (photo_count IN (3, 4));

ALTER TABLE public.frame_slots
  ADD COLUMN IF NOT EXISTS photo_index SMALLINT;

UPDATE public.frame_slots SET photo_index = slot_index WHERE photo_index IS NULL;

ALTER TABLE public.app_settings
  ADD COLUMN IF NOT EXISTS enable_3_photo BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS enable_4_photo BOOLEAN NOT NULL DEFAULT TRUE;

-- Frame bawaan 3 foto (3 foto kiri + 3 foto yang sama di kanan)
WITH new_frame AS (
  INSERT INTO public.frames (
    name, category, image_path, image_url, canvas_width, canvas_height,
    slot_count, photo_count, is_active, sort_order
  )
  SELECT
    'Varadayse Classic 3 Photo', '4R Strip', 'defaults/3-photo-classic-frame.png',
    '/assets/frames/3-photo-classic-frame.png', 1200, 1800, 6, 3, TRUE, 2
  WHERE NOT EXISTS (
    SELECT 1 FROM public.frames WHERE image_path = 'defaults/3-photo-classic-frame.png'
  )
  RETURNING id
)
INSERT INTO public.frame_slots (
  frame_id, slot_index, photo_index, x_percent, y_percent, width_percent, height_percent, aspect_ratio
)
SELECT id, v.slot_index, v.photo_index, v.x, v.y, 38.5000, 25.0000, '1:1'
FROM new_frame
CROSS JOIN (VALUES
  (1, 1,  7.2000,  5.0000),
  (2, 2,  7.2000, 32.5000),
  (3, 3,  7.2000, 60.0000),
  (4, 1, 54.3000,  5.0000),
  (5, 2, 54.3000, 32.5000),
  (6, 3, 54.3000, 60.0000)
) AS v(slot_index, photo_index, x, y);

NOTIFY pgrst, 'reload schema';
