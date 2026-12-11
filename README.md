# Varadyse Photobooth

Photo booth berbasis browser (HP, tablet, laptop) tanpa perlu install aplikasi. Ambil foto, edit, lalu bagikan lewat link galeri dan QR code.

## Fitur

- **3 mode pengambilan foto**: Auto photo strip, Manual, dan Gesture (pose peace sign lewat MediaPipe)
- **Editor**: frame (PNG transparan), filter, stiker, dan tanda tangan
- **Ekspor**: foto satuan, photo strip, GIF, video pendek (Live Photo), dan ZIP
- **Galeri bersama**: setiap sesi punya URL galeri unik dan QR code
- **Auto-hapus**: data sesi dihapus otomatis setelah 7 hari
- **Dashboard admin**: role OWNER / ADMIN / EDITOR, pengaturan slot frame dan penyesuaian kamera

## Tech Stack

React 18, Vite, TypeScript, Tailwind CSS, React Router, React Konva, Signature Pad, MediaPipe Tasks Vision, gif.js, JSZip, Supabase (Auth, Postgres, Storage, RLS, Edge Functions), Vercel.

## Menjalankan Secara Lokal

Prasyarat: Node.js 18+ dan akun [Supabase](https://supabase.com).

```bash
npm install
cp .env.example .env     # Windows PowerShell: copy .env.example .env
npm run dev
```

Isi `.env`:

| Variabel | Keterangan |
| --- | --- |
| `VITE_SUPABASE_URL` | URL project Supabase |
| `VITE_SUPABASE_ANON_KEY` | Anon (public) key Supabase |
| `VITE_PUBLIC_APP_URL` | URL publik aplikasi, dipakai untuk link galeri dan QR |

> Jangan pernah commit file `.env` atau `service_role` key. File `.env*` sudah masuk `.gitignore`.

Browser hanya mengizinkan kamera di `localhost` atau HTTPS.

## Setup Supabase

1. Jalankan migrasi berurutan di SQL Editor (atau lewat Supabase CLI):
   - `supabase/migrations/001_initial_schema.sql`
   - `supabase/migrations/002_storage_and_cron.sql`
2. Deploy Edge Functions dari `supabase/functions/`:
   - `create-session`
   - `verify-gallery-token`
   - `generate-live-photo`
   - `cleanup-expired-sessions`
3. Migrasi 002 menjadwalkan cleanup harian (pg_cron, 03:00) yang memanggil `cleanup-expired-sessions`. Atur dulu setting database `app.settings.edge_function_base_url` dan `app.settings.service_role_key` sebelum menjalankannya.
4. Buat akun admin lewat Supabase Auth, lalu beri role (OWNER / ADMIN / EDITOR) lewat tabel `admin_roles`.

## Deploy ke Vercel

1. Import repo ini di Vercel (framework preset: Vite).
2. Tambahkan tiga environment variable di atas.
3. Deploy. `vercel.json` sudah mengatur SPA rewrite dan header keamanan (izin kamera hanya untuk origin sendiri).

## Struktur Proyek

```
src/
  pages/        Home, Capture, Review, Editor, FinalResult, SharedGallery, Admin
  components/   common/, editor/
  hooks/        useCamera, usePeaceGesture, useLivePhotoBuffer, ...
  services/     sessionService, exportService, gifService, livePhotoService
  contexts/     AuthContext, BoothContext
  lib/          klien Supabase
supabase/
  migrations/   skema database, storage, cron
  functions/    Edge Functions
```

## Rute

`/` · `/capture` · `/review` · `/editor` · `/result/:sessionId` · `/gallery/:token` · `/admin/login` · `/admin` (dilindungi)

## Script

| Perintah | Fungsi |
| --- | --- |
| `npm run dev` | Dev server |
| `npm run build` | Type-check dan build produksi |
| `npm run preview` | Preview hasil build |
