-- 008: SEO lanjutan & Google Search Console. Aman dijalankan ulang.
ALTER TABLE public.app_settings
  ADD COLUMN IF NOT EXISTS site_url TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS author TEXT NOT NULL DEFAULT 'Luthfi Nabil Ramadhan',
  ADD COLUMN IF NOT EXISTS google_verification TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS noindex BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS behind_title TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS behind_description TEXT NOT NULL DEFAULT '';

NOTIFY pgrst, 'reload schema';
