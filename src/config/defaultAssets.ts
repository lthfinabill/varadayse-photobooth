import { AppSettingsConfig, FilterConfig, FrameAsset, StickerAsset } from '../types/booth';
import { buildDefaultSlots } from './photoLayouts';

export const DEFAULT_SETTINGS: AppSettingsConfig = {
  countdown_seconds: 3,
  photos_per_session: 4,
  auto_snap_interval_seconds: 3,
  retention_days: 7,
  preferred_resolution: '1920x1080',
  preferred_aspect_ratio: '4:3',
  enable_gesture_capture: true,
  enable_live_photo: true,
  enable_1_photo: true,
  enable_3_photo: true,
  enable_4_photo: true,
  enable_6_photo: true,
};

export const DEFAULT_FRAMES: FrameAsset[] = [
  {
    id: 'default-4r-classic',
    name: 'Varadayse 4R Classic',
    category: '4R Strip',
    image_url: '/assets/frames/4r-example-frame.png',
    canvas_width: 1200,
    canvas_height: 1800,
    slot_count: 4,
    photo_count: 4,
    is_active: true,
    slots: buildDefaultSlots(4),
  },
  {
    id: 'default-3-photo-classic',
    name: 'Varadayse 3 Photo Classic',
    category: '4R Strip',
    image_url: '/assets/frames/3-photo-classic-frame.png',
    canvas_width: 1200,
    canvas_height: 1800,
    slot_count: 6,
    photo_count: 3,
    is_active: true,
    slots: buildDefaultSlots(3),
  },
  {
    id: 'default-6-photo-classic',
    name: 'Varadayse 6 Photo Classic',
    category: '4R Strip',
    image_url: '/assets/frames/6-photo-classic-frame.png',
    canvas_width: 1200,
    canvas_height: 1800,
    slot_count: 6,
    photo_count: 6,
    is_active: true,
    slots: buildDefaultSlots(6),
  },
  {
    id: 'default-1-photo-classic',
    name: 'Varadayse 1 Photo Classic',
    category: '4R Strip',
    image_url: '/assets/frames/1-photo-classic-frame.png',
    canvas_width: 1200,
    canvas_height: 1800,
    slot_count: 1,
    photo_count: 1,
    is_active: true,
    slots: buildDefaultSlots(1),
  },
];

export const DEFAULT_STICKERS: StickerAsset[] = [
  {
    id: 'st-star',
    name: 'Snap Starburst',
    category: 'Retro',
    image_url: '/assets/stickers/star-retro.png',
    is_active: true,
  },
  {
    id: 'st-badge',
    name: 'Varadayse Tag',
    category: 'Editorial',
    image_url: '/assets/stickers/badge-varadayse.png',
    is_active: true,
  },
  {
    id: 'st-stamp',
    name: 'Enjoyy Stamp',
    category: 'Retro',
    image_url: '/assets/stickers/sage-stamp.png',
    is_active: true,
  },
  {
    id: 'st-tape',
    name: 'Memo Tape',
    category: 'Editorial',
    image_url: '/assets/stickers/tape-memo.png',
    is_active: true,
  },
];

export const DEFAULT_FILTERS: FilterConfig[] = [
  { id: 'f-1', slug: 'original', name: 'Original', css_filter: 'none', is_active: true },
  { id: 'f-2', slug: 'mono', name: 'Mono', css_filter: 'grayscale(100%) contrast(115%)', is_active: true },
  { id: 'f-3', slug: 'sepia', name: 'Sepia', css_filter: 'sepia(75%) contrast(105%) brightness(102%)', is_active: true },
  { id: 'f-4', slug: 'vintage', name: 'Vintage', css_filter: 'sepia(35%) contrast(92%) brightness(105%) saturate(85%)', is_active: true },
  { id: 'f-5', slug: 'warm', name: 'Warm', css_filter: 'sepia(22%) saturate(125%) brightness(104%) hue-rotate(-6deg)', is_active: true },
  { id: 'f-6', slug: 'cool', name: 'Cool', css_filter: 'saturate(95%) brightness(103%) hue-rotate(12deg) contrast(105%)', is_active: true },
  { id: 'f-7', slug: 'fade', name: 'Fade', css_filter: 'contrast(82%) brightness(108%) saturate(80%)', is_active: true },
  { id: 'f-8', slug: 'bw', name: 'Black and White', css_filter: 'grayscale(100%) contrast(145%) brightness(98%)', is_active: true },
];
