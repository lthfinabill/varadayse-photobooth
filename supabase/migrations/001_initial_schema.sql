-- Aktifkan ekstensi UUID & Crypto
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TYPE admin_role_type AS ENUM ('OWNER', 'ADMIN', 'EDITOR');

-- 1. PROFILES
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT UNIQUE NOT NULL,
  full_name TEXT,
  avatar_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. ADMIN_ROLES
CREATE TABLE public.admin_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  role admin_role_type NOT NULL DEFAULT 'EDITOR',
  assigned_by UUID REFERENCES public.profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE OR REPLACE FUNCTION public.get_admin_role(uid UUID)
RETURNS admin_role_type
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT role FROM public.admin_roles WHERE user_id = uid LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.is_staff(uid UUID)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT EXISTS (SELECT 1 FROM public.admin_roles WHERE user_id = uid);
$$;

-- 3. FRAMES
CREATE TABLE public.frames (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT '4R Strip',
  image_path TEXT NOT NULL,
  image_url TEXT NOT NULL,
  canvas_width INTEGER NOT NULL DEFAULT 1200,
  canvas_height INTEGER NOT NULL DEFAULT 1800,
  slot_count INTEGER NOT NULL DEFAULT 4,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_by UUID REFERENCES public.profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. FRAME_SLOTS
CREATE TABLE public.frame_slots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  frame_id UUID NOT NULL REFERENCES public.frames(id) ON DELETE CASCADE,
  slot_index INTEGER NOT NULL CHECK (slot_index BETWEEN 1 AND 8),
  x_percent NUMERIC(7,4) NOT NULL,
  y_percent NUMERIC(7,4) NOT NULL,
  width_percent NUMERIC(7,4) NOT NULL,
  height_percent NUMERIC(7,4) NOT NULL,
  aspect_ratio TEXT NOT NULL DEFAULT '3:4',
  default_zoom NUMERIC(5,2) NOT NULL DEFAULT 1.00,
  offset_x NUMERIC(6,2) NOT NULL DEFAULT 0.00,
  offset_y NUMERIC(6,2) NOT NULL DEFAULT 0.00,
  rotation_deg NUMERIC(6,2) NOT NULL DEFAULT 0.00,
  UNIQUE(frame_id, slot_index)
);

-- 5. STICKERS
CREATE TABLE public.stickers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'Editorial',
  image_path TEXT NOT NULL,
  image_url TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_by UUID REFERENCES public.profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. FILTERS
CREATE TABLE public.filters (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  css_filter TEXT NOT NULL,
  canvas_matrix JSONB NOT NULL DEFAULT '{}'::jsonb,
  lut_storage_path TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. SESSIONS (Masa simpan otomatis 7 hari)
CREATE TABLE public.sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_code TEXT UNIQUE NOT NULL,
  access_token TEXT UNIQUE NOT NULL DEFAULT encode(gen_random_bytes(32), 'hex'),
  selected_frame_id UUID REFERENCES public.frames(id) ON DELETE SET NULL,
  selected_filter_slug TEXT DEFAULT 'original',
  live_photo_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '7 days'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_sessions_expires_at ON public.sessions(expires_at);
CREATE INDEX idx_sessions_access_token ON public.sessions(access_token);

-- 8. SESSION_PHOTOS
CREATE TABLE public.session_photos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL REFERENCES public.sessions(id) ON DELETE CASCADE,
  slot_index INTEGER NOT NULL CHECK (slot_index BETWEEN 1 AND 4),
  still_storage_path TEXT NOT NULL,
  live_mov_storage_path TEXT,
  live_content_uuid UUID,
  width INTEGER,
  height INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(session_id, slot_index)
);

-- 9. SESSION_EXPORTS
CREATE TABLE public.session_exports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL REFERENCES public.sessions(id) ON DELETE CASCADE,
  export_type TEXT NOT NULL CHECK (export_type IN ('STILL_SET', 'FRAMED_PHOTO', 'PHOTO_STRIP', 'GIF', 'LIVE_PHOTO_BUNDLE')),
  storage_bucket TEXT NOT NULL,
  storage_path TEXT NOT NULL,
  file_size_bytes BIGINT DEFAULT 0,
  mime_type TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. APP_SETTINGS
CREATE TABLE public.app_settings (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  countdown_seconds INTEGER NOT NULL DEFAULT 3,
  photos_per_session INTEGER NOT NULL DEFAULT 4,
  auto_snap_interval_seconds INTEGER NOT NULL DEFAULT 3,
  retention_days INTEGER NOT NULL DEFAULT 7,
  preferred_resolution TEXT NOT NULL DEFAULT '1920x1080',
  preferred_aspect_ratio TEXT NOT NULL DEFAULT '4:3',
  enable_gesture_capture BOOLEAN NOT NULL DEFAULT TRUE,
  enable_live_photo BOOLEAN NOT NULL DEFAULT TRUE,
  updated_by UUID REFERENCES public.profiles(id),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 11. ACTIVITY_LOGS
CREATE TABLE public.activity_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  actor_email TEXT,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ROW LEVEL SECURITY
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.frames ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.frame_slots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stickers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.filters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.session_photos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.session_exports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public read active frames" ON public.frames FOR SELECT USING (is_active = TRUE OR public.is_staff(auth.uid()));
CREATE POLICY "Public read frame slots" ON public.frame_slots FOR SELECT USING (TRUE);
CREATE POLICY "Public read active stickers" ON public.stickers FOR SELECT USING (is_active = TRUE OR public.is_staff(auth.uid()));
CREATE POLICY "Public read active filters" ON public.filters FOR SELECT USING (is_active = TRUE OR public.is_staff(auth.uid()));
CREATE POLICY "Public read app settings" ON public.app_settings FOR SELECT USING (TRUE);

CREATE POLICY "Staff insert frames" ON public.frames FOR INSERT WITH CHECK (public.is_staff(auth.uid()));
CREATE POLICY "Staff update frames" ON public.frames FOR UPDATE USING (public.is_staff(auth.uid()));
CREATE POLICY "Admin delete frames" ON public.frames FOR DELETE USING (public.get_admin_role(auth.uid()) IN ('OWNER', 'ADMIN'));

CREATE POLICY "Owner/Admin manage frame slots" ON public.frame_slots FOR ALL USING (public.get_admin_role(auth.uid()) IN ('OWNER', 'ADMIN'));

CREATE POLICY "Staff insert stickers" ON public.stickers FOR INSERT WITH CHECK (public.is_staff(auth.uid()));
CREATE POLICY "Staff update stickers" ON public.stickers FOR UPDATE USING (public.is_staff(auth.uid()));
CREATE POLICY "Admin delete stickers" ON public.stickers FOR DELETE USING (public.get_admin_role(auth.uid()) IN ('OWNER', 'ADMIN'));

CREATE POLICY "Owner/Admin manage filters" ON public.filters FOR ALL USING (public.get_admin_role(auth.uid()) IN ('OWNER', 'ADMIN'));
CREATE POLICY "Owner update app_settings" ON public.app_settings FOR UPDATE USING (public.get_admin_role(auth.uid()) = 'OWNER');
CREATE POLICY "Staff read admin_roles" ON public.admin_roles FOR SELECT USING (public.is_staff(auth.uid()));
CREATE POLICY "Owner manage admin_roles" ON public.admin_roles FOR ALL USING (public.get_admin_role(auth.uid()) = 'OWNER');

CREATE POLICY "Staff read profiles" ON public.profiles FOR SELECT USING (public.is_staff(auth.uid()));
CREATE POLICY "Users update own profile" ON public.profiles FOR UPDATE USING (auth.uid() = id);
CREATE POLICY "Staff read logs" ON public.activity_logs FOR SELECT USING (public.is_staff(auth.uid()));
CREATE POLICY "Staff insert logs" ON public.activity_logs FOR INSERT WITH CHECK (public.is_staff(auth.uid()));

CREATE POLICY "Staff read sessions" ON public.sessions FOR SELECT USING (public.is_staff(auth.uid()));
CREATE POLICY "Staff read session_photos" ON public.session_photos FOR SELECT USING (public.is_staff(auth.uid()));
CREATE POLICY "Staff read session_exports" ON public.session_exports FOR SELECT USING (public.is_staff(auth.uid()));

-- SEED DATA
INSERT INTO public.app_settings (id, countdown_seconds, photos_per_session, auto_snap_interval_seconds, retention_days)
VALUES (1, 3, 4, 3, 7)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.filters (slug, name, css_filter, sort_order) VALUES
  ('original', 'Original', 'none', 1),
  ('mono', 'Mono', 'grayscale(100%) contrast(115%)', 2),
  ('sepia', 'Sepia', 'sepia(75%) contrast(105%) brightness(102%)', 3),
  ('vintage', 'Vintage', 'sepia(35%) contrast(92%) brightness(105%) saturate(85%)', 4),
  ('warm', 'Warm', 'sepia(22%) saturate(125%) brightness(104%) hue-rotate(-6deg)', 5),
  ('cool', 'Cool', 'saturate(95%) brightness(103%) hue-rotate(12deg) contrast(105%)', 6),
  ('fade', 'Fade', 'contrast(82%) brightness(108%) saturate(80%)', 7),
  ('bw', 'Black and White', 'grayscale(100%) contrast(145%) brightness(98%)', 8)
ON CONFLICT (slug) DO NOTHING;

WITH inserted_frame AS (
  INSERT INTO public.frames (name, category, image_path, image_url, canvas_width, canvas_height, slot_count, is_active, sort_order)
  VALUES ('Varadayse Classic 4R', '4R Strip', 'defaults/4r-example-frame.png', '/assets/frames/4r-example-frame.png', 1200, 1800, 4, TRUE, 1)
  RETURNING id
)
INSERT INTO public.frame_slots (frame_id, slot_index, x_percent, y_percent, width_percent, height_percent, aspect_ratio)
SELECT id, 1, 7.2000, 5.0000, 38.5000, 37.2000, '3:4' FROM inserted_frame
UNION ALL
SELECT id, 2, 54.3000, 5.0000, 38.5000, 37.2000, '3:4' FROM inserted_frame
UNION ALL
SELECT id, 3, 7.2000, 47.8000, 38.5000, 37.2000, '3:4' FROM inserted_frame
UNION ALL
SELECT id, 4, 54.3000, 47.8000, 38.5000, 37.2000, '3:4' FROM inserted_frame;
