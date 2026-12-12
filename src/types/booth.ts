export interface FrameSlotConfig {
  id: string;
  slot_index: number;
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
  gifBlob: Blob;
  liveZipBlob: Blob;
}
