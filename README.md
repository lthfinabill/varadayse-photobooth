# Varadayse Photobooth

A browser-based photo booth that runs on phones, tablets, and laptops with no app install. Guests choose a 1-, 3-, 4-, or 6-photo session, decorate the strip with frames, filters, stickers, and a signature, then download the results or scan a QR code to open their own private gallery.

> **License:** proprietary, all rights reserved. See [LICENSE.md](LICENSE.md).

## Features

- **Choose your option:** before the session guests pick a **1-, 3-, 4-, or 6-photo** set. Each option can be switched on or off in the admin dashboard (if only one stays on, guests skip the page).
  - **1 photo:** one large photo.
  - **3 photos:** 3 photos on the left and the same 3 photos repeated on the right (a strip meant to be cut in half).
  - **4 photos:** 2 photos on the left and 2 on the right, all different.
  - **6 photos:** 3 rows of 2, all different.
- **Three capture modes:** automatic, manual shutter, and gesture capture (hold a peace sign, detected with MediaPipe Hand Landmarker). The countdown numbers and photo boxes have small pop animations (disabled for users who prefer reduced motion).
- **Review and retake:** every photo can be retaken, and the review thumbnails play the short live clip of each shot.
- **Editor:** transparent PNG frames, filters (Original, Mono, Sepia, Vintage, Warm, Cool, Fade), stickers, a hand-drawn signature, and per-photo zoom and position. Photos that appear twice on a frame (3-photo layout) always share the same crop.
- **Exports:** individual photos, the framed strip (up to 2400 × 3600 px), an animated GIF, and an Apple Live Photo package.
- **Apple Live Photo:** each shot also records a short clip; the export is a JPG + MOV pair carrying the same Apple content identifier (see [Apple Live Photo notes](#apple-live-photo-notes)).
- **Shared gallery:** every session gets a unique link and QR code; session data is deleted automatically after 7 days.
- **Admin dashboard:** role-based access (`OWNER`, `ADMIN`, `EDITOR`) to manage frames, stickers, slot layouts with a visual editor, option switches, and site SEO settings (see [Admin dashboard](#admin-dashboard)).
- **Asset sync from GitHub:** frames and stickers committed to the repository are loaded automatically and can then be managed in the admin dashboard.
- **Behind Us:** a one-page story (how Varadayse began, the maker, how it works, contact links, and a "Send ur photostrip design" email button) opened from the button at the top right of every page. The `OWNER` can edit everything (texts, steps, maker photo, contact links, and the design-submission email) in the admin dashboard's **Behind Us** tab. The built-in defaults live in `src/config/behindUs.ts`.
- **Responsive:** designed for phones (including small iPhones), tablets, and desktop. The Sora font is bundled with the app, so the typography looks the same on every device.

## Tech stack

| Area | Technology |
| --- | --- |
| Frontend | React 18, TypeScript, Vite, Tailwind CSS, React Router, Sora (via `@fontsource-variable/sora`) |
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
| `VITE_GITHUB_OWNER` | GitHub username that owns the asset repository (default `lthfinabill`) |
| `VITE_GITHUB_REPO` | Repository that holds the frame and sticker files (default `varadayse-photobooth`) |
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

1. Run the SQL files in `supabase/migrations/` **in order**. All of them can be re-run safely.

   | File | Purpose |
   | --- | --- |
   | `001_initial_schema.sql` | Tables, row level security, default frames, stickers, and settings |
   | `002_storage_and_cron.sql` | Storage buckets and the daily cleanup job |
   | `003_github_asset_sync.sql` | Columns used by the GitHub asset sync |
   | `004_site_metadata_settings.sql` | Site title, favicon, and SEO columns in `app_settings` |
   | `005_photo_layouts.sql` | 3-photo and 4-photo layouts (`photo_count`, `photo_index`, option switches) and the default 3-photo frame |
   | `006_photo_counts_1_and_6.sql` | 1-photo and 6-photo layouts, option switches, and their default frames |
   | `007_behind_us_content.sql` | `behind_us` column in `app_settings` that stores the editable Behind Us content |

   The last statement of `004`, `005`, and `006` reloads the PostgREST schema cache. If the admin shows an error like *"Could not find the 'photo_count' column of 'frames' in the schema cache"*, a migration has not been run yet.
2. Deploy the edge functions in `supabase/functions/`:
   - `create-session`
   - `verify-gallery-token`
   - `cleanup-expired-sessions`
   - `generate-live-photo` (not used by the app any more; it can be removed)
3. Create an admin user in Supabase Auth, then add that user to the `admin_roles` table with the `OWNER` role.
4. For the scheduled cleanup, make sure `pg_cron` and `pg_net` are enabled and the `app.settings.edge_function_base_url` and `app.settings.service_role_key` database settings are configured.

## Frames and stickers

Put transparent PNG, WebP, JPG, or SVG files directly inside one of these folders:

```
asset/frame/            asset/sticker/             # recommended
public/assets/frames/   public/assets/stickers/    # also scanned
```

Commit and push them to the configured branch, then press **Sync GitHub** in the admin dashboard. The app reads the repository tree with two GitHub API requests and serves images through jsDelivr, pinned to the latest commit so new files appear immediately. The sync message reports how many files were found, which folders were scanned, and any problem (for example the GitHub API rate limit of 60 requests per hour per IP). If GitHub cannot be reached, the booth falls back to the last list that loaded successfully. Built-in default assets are not listed twice.

### Frame image quality

The export canvas is 1200 × 1800 px (2:3). Export your frame PNG at least at that size. For the sharpest result use **2400 × 3600 px**: the exported photo is then rendered at 2400 × 3600 as well (larger frames are scaled down to that size). A smaller frame (for example 375 × 563 px) is stretched up and looks blurry next to the sharp camera photos. The admin dashboard shows each frame's pixel size and warns about low resolution.

### Frame layouts

Every frame is designed for exactly one layout: 1, 3, 4, or 6 photos. The booth only offers frames that match the guest's choice. New frames default to 4 photos; name the file with `1photo`, `3photo`, or `6photo` (`-photo`, `-foto`, and `_photo` variants also work, for example `neon-6photo.png`) to default to that layout, or change **Photo layout** of any frame in the admin dashboard.

Default slot positions, in pixels on the 1200 × 1800 canvas (the admin dashboard stores them as percentages). Slots are drawn *under* the frame, so make each transparent hole a few pixels smaller than its slot:

| Layout | Slots | Left column x | Right column x | Rows y | Slot size |
| --- | --- | --- | --- | --- | --- |
| 1 photo | 1 | 86 (one large photo) | – | 90 | 1027 × 1188 |
| 3 photos | 6 (photos 1–3 on both sides) | 86 | 652 | 90 / 585 / 1080 | 462 × 450 |
| 4 photos | 4 | 86 | 656 | 93 / 866 | 461 × 665 |
| 6 photos | 6 | 86 | 652 | 90 / 585 / 1080 | 462 × 450 |

Built-in `Varadayse Classic` frames for all four layouts are used until you add your own.

## Admin dashboard

The admin dashboard is in English.

| Tab | What you can do |
| --- | --- |
| Overview | Session, photo, and export counters |
| Frames | Sync from GitHub, upload a frame for a chosen layout, rename, reorder, activate or deactivate, change **Photo layout** (resets the slots to that layout's defaults), delete. Each card shows the image's pixel size and warns when it is too small |
| Camera & Frame Slots | Visual slot editor: the frame is shown with the slots underneath it. Click a slot to select it, drag to move it, drag the yellow corner to resize it, use the arrow keys to nudge (Shift = bigger steps, Alt + arrows = size). Each slot can be assigned to a photo number. **Save All Slots** stores everything at once |
| Stickers, Filters & LUT | Manage stickers and filters |
| Behind Us | Edit the Behind Us page: intro, story, maker (name, role, photo upload), how-it-works steps (add, remove, reorder), contact links (leave one empty to hide its button), and the "Send ur photostrip design" email. **Save** and **Reset to defaults** require the `OWNER` role |
| General Settings | Countdown, retention days, **switches for the 1/3/4/6-photo options**, and site title, favicon, and SEO (saving requires the `OWNER` role) |
| Multi-Admin | Lists staff accounts and their roles (roles are assigned in the `admin_roles` table) |

## Routes

| Path | Purpose |
| --- | --- |
| `/` | Home |
| `/choose` | Choose a 1-, 3-, 4-, or 6-photo session |
| `/behind-us` | Behind Us: story, maker, how it works, contact |
| `/capture` | Camera and capture |
| `/review` | Review and retake |
| `/editor` | Frames, filters, stickers, signature, export |
| `/result/:sessionId` | Final result and QR code |
| `/gallery/:token` | Shared gallery |
| `/admin/login`, `/admin` | Admin login and dashboard |

## Apple Live Photo notes

A Live Photo is always a pair of files linked by the same identifier, and a web page cannot write one directly into the Photos library. The app exports a ZIP containing matching `IMG_*.JPG` and `IMG_*.MOV` files:

- The JPG carries the Apple MakerNote content identifier.
- The MOV is encoded to H.264 in the browser with ffmpeg.wasm, carries the `com.apple.quicktime.content.identifier` metadata with the same UUID, and includes a `still-image-time` metadata track (like a real iPhone Live Photo) marking the moment of the still photo.
- The conversion starts in the background as soon as the editor opens, so saving is usually quick. If ffmpeg cannot be loaded (for example offline), saving continues without the MOV after at most 45 seconds.

Apple Photos only merges the pair when **both files are imported together**:

1. **Mac:** extract the ZIP, then Photos → File → Import and select both files of a pair.
2. **AirDrop:** select both files of a pair and AirDrop them to a Mac, iPhone, or iPad.
3. **iCloud.com → Photos → Upload:** select both files of a pair.

Saving the files one by one ("Save Image" / "Save Video") or with "Save 2 Items" from the Files app usually produces a separate photo and video instead of a Live Photo. The first export downloads about 25 MB of ffmpeg.wasm from a CDN, so an internet connection is required. A fully automatic one-tap save on iPhone would need a native app (it must use the Photos framework to add the photo and its paired video in a single request).

## Search engines (Google Search Console)

The app ships with the basics Google needs: `public/robots.txt`, `public/sitemap.xml`, a favicon (`public/favicon.png`), a social preview image (`public/og-banner.png`, 1200 × 630), absolute Open Graph tags and structured data in `index.html`, and per-route `robots` and `canonical` tags (`src/components/common/RouteMeta.tsx`). Only `/` and `/behind-us` are indexable; the photo session pages, galleries, results, and the admin are `noindex`.

The canonical host is `https://www.varadayse.my.id`. To use another host, change `src/config/site.ts`, `public/robots.txt`, `public/sitemap.xml`, and the absolute URLs in `index.html`.

To add the site to Google Search Console:

1. Open [Search Console](https://search.google.com/search-console) → **Add property**.
2. Choose how to verify:
   - **URL prefix** (`https://www.varadayse.my.id/`) with the **HTML tag** method: copy the `<meta name="google-site-verification" content="…">` tag into `index.html` (a commented example is already there), deploy, then press **Verify**. Or use the **HTML file** method: put the downloaded `google….html` file in `public/` and deploy.
   - **Domain** property: add the DNS `TXT` record Google gives you at your domain's DNS provider.
3. After verification, open **Sitemaps** and submit `sitemap.xml`.
4. Use **URL inspection → Request indexing** for `/` and `/behind-us`.

If both `varadayse.my.id` and `www.varadayse.my.id` serve the site, redirect one to the other in the Vercel domain settings so Google sees a single address.

## Deployment

The project is configured for Vercel (`vercel.json` includes SPA rewrites and security headers). Add the environment variables above in the Vercel project settings and deploy from the `main` branch.

## Project structure

```
src/
├── components/   # editor preview, admin settings and slot editor, shared UI
├── config/       # default assets, photo layouts and default slot positions
├── contexts/     # booth state and authentication
├── hooks/        # camera, gesture detection, live clip recording
├── lib/          # Supabase client
├── pages/        # route pages
├── services/     # export, GIF, Live Photo, session, GitHub asset sync
├── styles/       # global styles
└── types/        # shared TypeScript types
supabase/
├── functions/    # edge functions
└── migrations/   # SQL migrations (001 to 007)
asset/            # frames and stickers loaded from GitHub
public/assets/    # built-in frames, stickers, and logos
```

## Author

Created by **Luthfi Nabil Ramadhan** — [@lthfinabill](https://github.com/lthfinabill).

For permission requests, contact [luthfinabilramadhan@gmail.com](mailto:luthfinabilramadhan@gmail.com).
