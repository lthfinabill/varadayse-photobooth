export type PhotoCount = 1 | 3 | 4 | 6;

export interface FrameSlotConfig {
  id: string;
  /** Urutan slot di frame (unik per frame). Frame 3 foto punya 6 slot. */
  slot_index: number;
  /** Foto ke berapa yang mengisi slot ini. Jika kosong, sama dengan slot_index. */
  photo_index?: number | null;
  x_percent: number;
  y_percent: number;
  width_percent: number;
  height_percent: number;
  aspect_ratio: string;
  default_zoom: number;
  offset_x: number;
  offset_y: number;
  rotation_deg: number;
}

export interface FrameAsset {
  id: string;
  name: string;
  category: string;
  image_url: string;
  canvas_width: number;
  canvas_height: number;
  slot_count: number;
  /** Frame ini dirancang untuk sesi 1, 3, 4, atau 6 foto. */
  photo_count: PhotoCount;
  is_active: boolean;
  sort_order?: number;
  source?: 'github' | 'supabase' | 'default';
  github_path?: string | null;
  github_sha?: string | null;
  slots: FrameSlotConfig[];
}

export interface StickerAsset {
  id: string;
  name: string;
  category: string;
  image_url: string;
  is_active: boolean;
  sort_order?: number;
  source?: 'github' | 'supabase' | 'default';
  github_path?: string | null;
  github_sha?: string | null;
}

export interface FilterConfig {
  id: string;
  slug: string;
  name: string;
  css_filter: string;
  lut_storage_path?: string | null;
  is_active: boolean;
}

export interface AppSettingsConfig {
  countdown_seconds: number;
  photos_per_session: number;
  auto_snap_interval_seconds: number;
  retention_days: number;
  preferred_resolution: string;
  preferred_aspect_ratio: string;
  enable_gesture_capture: boolean;
  enable_live_photo: boolean;
  /** Pilihan jumlah foto di halaman pilih opsi. Kosong dianggap aktif. */
  enable_1_photo?: boolean;
  enable_3_photo?: boolean;
  enable_4_photo?: boolean;
  enable_6_photo?: boolean;
}

export interface CapturedSnap {
  slotIndex: number;
  stillDataUrl: string;
  stillBlob: Blob;
  liveVideoBlob?: Blob | null;
  /** Detik di dalam klip live tempat shutter ditekan. */
  liveStillTimeSec?: number;
  /** True jika foto diam dicerminkan (kamera depan) sementara klip aslinya tidak. */
  liveMirrored?: boolean;
  liveContentUuid: string;
  capturedAt: number;
  width: number;
  height: number;
}

export interface SlotTransform {
  zoom: number;
  offsetX: number;
  offsetY: number;
}

export interface PlacedSticker {
  uid: string;
  src: string;
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  isSignature?: boolean;
}

export interface SavedSessionResult {
  sessionId: string;
  sessionCode: string;
  accessToken: string;
  galleryUrl: string;
  expiresAt: string;
  framedDataUrl: string;
  framedBlob: Blob;
  gifBlob?: Blob;
  liveZipBlob?: Blob;
}
