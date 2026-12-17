# Varadayse Photobooth

A browser-based photo booth that runs on phones, tablets, and laptops with no app install. Guests take a four-photo session, decorate the strip with frames, filters, stickers, and a signature, then download the results or scan a QR code to open their own private gallery.

> **License:** proprietary, all rights reserved. See [LICENSE.md](LICENSE.md).

## Features

- **Choose your option:** before the session guests pick a 1-, 3-, 4-, or 6-photo set (each option can be switched on or off in the admin dashboard). A 4-photo frame places 2 photos on the left and 2 on the right; a 3-photo frame places the same 3 photos on both the left and the right; a 6-photo frame has 3 rows of 2 different photos; a 1-photo frame has one large photo.
- **Three capture modes:** automatic photo strip, manual shutter, and gesture capture (hold a peace sign, detected with MediaPipe Hand Landmarker).
- **One to six photos per session** with a configurable countdown and a retake option for any photo.
- **Editor:** transparent PNG frames with per-slot configuration, filters (Original, Mono, Sepia, Vintage, Warm, Cool, Fade), stickers, and a hand-drawn signature.
- **Exports:** individual photos, the framed strip, an animated GIF, and a ZIP package.
- **Apple Live Photo:** each shot also records a short clip and exports a JPG + MOV pair that carries the same Apple content identifier (see [Live Photo notes](#apple-live-photo-notes)).
- **Shared gallery:** every session gets a unique link and QR code; session data is deleted automatically after 7 days.
- **Admin dashboard:** role-based access (`OWNER`, `ADMIN`, `EDITOR`) to manage frames, stickers, slot layouts, camera adjustments, and site SEO settings.
- **Asset sync from GitHub:** frames and stickers placed in the `asset/` folder are loaded automatically and can then be managed in the admin panel.

## Tech stack

| Area | Technology |
| --- | --- |
| Frontend | React 18, TypeScript, Vite, Tailwind CSS, React Router |
| Editor | Konva / react-konva, Signature Pad |
| Camera and AI | MediaDevices API, MediaRecorder, MediaPipe Tasks Vision |
| Export | gif.js, JSZip, piexifjs, ffmpeg.wasm |
| Backend | Supabase (Auth, Postgres with RLS, Storage, Edge Functions, pg_cron) |
| Hosting | Vercel |

## Getting started

### Prerequisites

- Node.js 18 or newer
- A Supabase project
- A browser with camera access (HTTPS is required outside `localhost`)

### Installation

```bash
git clone https://github.com/lthfinabill/varadayse-photobooth.git
cd varadayse-photobooth
npm install
cp .env.example .env
```

Fill in `.env`:

| Variable | Description |
| --- | --- |
| `VITE_SUPABASE_URL` | Your Supabase project URL |
| `VITE_SUPABASE_ANON_KEY` | Your Supabase public anon key |
| `VITE_PUBLIC_APP_URL` | Public URL of the deployed site, used to build gallery links |
| `VITE_GITHUB_OWNER` | GitHub username that owns the asset repository |
| `VITE_GITHUB_REPO` | Repository that holds the `asset/` folder (default `varadayse-photobooth`) |
| `VITE_GITHUB_BRANCH` | Branch to read assets from (default `main`) |
| `VITE_GITHUB_ASSET_PATH` | Asset folder inside the repository (default `asset`) |

Never commit `.env` or any service role key.

### Run locally

```bash
npm run dev      # start the dev server on http://localhost:5173
npm run build    # type-check and create a production build
npm run preview  # preview the production build
```

## Supabase setup

1. Run the SQL files in `supabase/migrations/` in order (`001` to `006`). They create the schema, row level security policies, storage buckets, the daily cleanup job, GitHub asset sync tables, and site metadata settings.
2. Deploy the edge functions in `supabase/functions/`:
   - `create-session`
   - `verify-gallery-token`
   - `cleanup-expired-sessions`
   - `generate-live-photo` (currently unused by the app)
3. Create an admin user in Supabase Auth, then add that user to the `admin_roles` table with the `OWNER` role.
4. For the scheduled cleanup, make sure `pg_cron` and `pg_net` are enabled and the `app.settings.edge_function_base_url` and `app.settings.service_role_key` database settings are configured.

## Frames and stickers

Put transparent PNG, WebP, JPG, or SVG files directly inside one of these folders:

```
asset/frame/            asset/sticker/             # recommended
public/assets/frames/   public/assets/stickers/    # also scanned
```

Commit and push them to the configured branch, then press **Sync GitHub** in the admin dashboard. The app reads the repository tree with two GitHub API requests and serves images through jsDelivr, pinned to the latest commit so new files appear immediately. The sync message reports how many files were found, which folders were scanned, and any problem (for example the GitHub API rate limit of 60 requests per hour per IP). If GitHub cannot be reached, the booth falls back to the last list that loaded successfully. Built-in default assets are not listed twice. Slot positions and display settings can be adjusted in the admin dashboard.

**Frame image quality:** the export canvas is 1200 × 1800 px (2:3). Export your frame PNG at least at that size; for the sharpest result use **2400 × 3600 px**, in which case the exported photo is also rendered at 2400 × 3600 (frames larger than that are scaled down to 2400 × 3600). A smaller frame (for example 375 × 563 px) is stretched up and looks blurry next to the sharp camera photos; the admin dashboard shows each frame's pixel size and warns about low resolution.

Every frame is designed for one layout: 1, 3, 4, or 6 photos. New frames default to 4 photos; name the file with `1photo`, `3photo`, `6photo` (also `-photo`, `-foto`, `_photo` variants, for example `neon-6photo.png`) to default to that layout, or change the **Layout Foto** of any frame in the admin dashboard. A 3-photo frame has six slots (three on each side) and the right side repeats the left photos. Built-in `Varadayse Classic` frames for 1, 3, 4, and 6 photos are used until you add your own.

## Routes

| Path | Purpose |
| --- | --- |
| `/` | Home |
| `/choose` | Choose a 1-, 3-, 4-, or 6-photo session |
| `/capture` | Camera and capture |
| `/review` | Review and retake |
| `/editor` | Frames, filters, stickers, signature, export |
| `/result/:sessionId` | Final result and QR code |
| `/gallery/:token` | Shared gallery |
| `/admin/login`, `/admin` | Admin login and dashboard |

## Apple Live Photo notes

Browsers cannot save a Live Photo directly, so the app exports a ZIP containing matching `IMG_*.JPG` and `IMG_*.MOV` files:

- The JPG carries the Apple MakerNote content identifier.
- The MOV is encoded to H.264 in the browser with ffmpeg.wasm and carries the `com.apple.quicktime.content.identifier` metadata with the same UUID.

A Live Photo is always a pair of files linked by the same identifier, and a web page cannot write one directly into the Photos library. Apple Photos only merges the pair when **both files are imported together**:

1. **Mac:** extract the ZIP, then Photos → File → Import and select both files of a pair.
2. **AirDrop:** select both files of a pair and AirDrop them to a Mac, iPhone, or iPad.
3. **iCloud.com → Photos → Upload:** select both files of a pair.

Saving the files one by one ("Save Image" / "Save Video") or with "Save 2 Items" from the Files app usually produces a separate photo and video instead of a Live Photo. The first export downloads about 25 MB of ffmpeg.wasm from a CDN and takes a few seconds per photo, so an internet connection is required. A fully automatic one-tap save on iPhone would need a native app (it must use the Photos framework to add the photo and paired video in a single request).

## Deployment

The project is configured for Vercel (`vercel.json` includes SPA rewrites and security headers). Add the environment variables above in the Vercel project settings and deploy from the `main` branch.

## Project structure

```
src/
├── components/   # editor preview, admin settings, shared UI
├── config/       # default frames and stickers
├── contexts/     # booth state and authentication
├── hooks/        # camera, gesture detection, live clip recording
├── lib/          # Supabase client
├── pages/        # route pages
├── services/     # export, GIF, Live Photo, session, GitHub asset sync
├── styles/       # global styles
└── types/        # shared TypeScript types
supabase/
├── functions/    # edge functions
└── migrations/   # SQL migrations
asset/            # frames and stickers loaded from GitHub
```

## Author

Created by **Luthfi Nabil Ramadhan** — [@lthfinabill](https://github.com/lthfinabill).

For permission requests, contact [luthfinabilramadhan@gmail.com](mailto:luthfinabilramadhan@gmail.com).
