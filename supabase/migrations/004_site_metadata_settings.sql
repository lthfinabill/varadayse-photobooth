-- 004: Identitas web, favicon & SEO (dibaca oleh useSiteMetadata dan panel SEO di admin).
-- Kolom ditambahkan ke baris tunggal app_settings (id = 1). Aman dijalankan ulang.
ALTER TABLE public.app_settings
  ADD COLUMN IF NOT EXISTS site_title TEXT NOT NULL DEFAULT 'VARADAYSE PHOTOBOOTH — Interactive Studio',
  ADD COLUMN IF NOT EXISTS favicon_url TEXT NOT NULL DEFAULT '/favicon.png',
  ADD COLUMN IF NOT EXISTS meta_description TEXT NOT NULL DEFAULT 'Abadikan momen terbaikmu dengan pengalaman photobooth interaktif, frame eksklusif, dan fitur Live Photo dari VARADAYSE.',
  ADD COLUMN IF NOT EXISTS meta_keywords TEXT NOT NULL DEFAULT 'varadayse, photobooth, studio foto, live photo',
  ADD COLUMN IF NOT EXISTS og_image_url TEXT NOT NULL DEFAULT '/og-banner.png';

NOTIFY pgrst, 'reload schema';
