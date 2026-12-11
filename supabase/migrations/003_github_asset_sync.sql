-- Migrasi sinkronisasi otomatis folder GitHub (asset/frame & asset/sticker) ke Admin Panel
ALTER TABLE IF EXISTS public.frames
  ALTER COLUMN image_path SET DEFAULT 'github',
  ADD COLUMN IF NOT EXISTS github_path TEXT UNIQUE,
  ADD COLUMN IF NOT EXISTS github_sha TEXT,
  ADD COLUMN IF NOT EXISTS source TEXT NOT NULL DEFAULT 'github';

ALTER TABLE IF EXISTS public.stickers
  ALTER COLUMN image_path SET DEFAULT 'github',
  ADD COLUMN IF NOT EXISTS github_path TEXT UNIQUE,
  ADD COLUMN IF NOT EXISTS github_sha TEXT,
  ADD COLUMN IF NOT EXISTS source TEXT NOT NULL DEFAULT 'github';

CREATE INDEX IF NOT EXISTS idx_frames_github_path ON public.frames (github_path);
CREATE INDEX IF NOT EXISTS idx_stickers_github_path ON public.stickers (github_path);
