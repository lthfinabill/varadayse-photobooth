-- 007: Isi halaman "Behind Us" yang bisa diedit dari panel admin.
-- Disimpan sebagai JSON di baris tunggal app_settings (id = 1). NULL = pakai teks bawaan dari kode.
-- Hanya OWNER yang bisa mengubahnya (kebijakan "Owner update app_settings"); semua orang bisa membacanya.

ALTER TABLE public.app_settings
  ADD COLUMN IF NOT EXISTS behind_us JSONB;

NOTIFY pgrst, 'reload schema';
