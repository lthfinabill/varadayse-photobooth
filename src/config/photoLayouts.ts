import { FrameSlotConfig, PhotoCount } from '../types/booth';

export const PHOTO_COUNTS: PhotoCount[] = [4, 3];

export interface PhotoLayoutInfo {
  count: PhotoCount;
  title: string;
  tagline: string;
  /** Penjelasan susunan foto di frame (untuk panel admin). */
  arrangement: string;
}

export const PHOTO_LAYOUTS: Record<PhotoCount, PhotoLayoutInfo> = {
  4: {
    count: 4,
    title: '4 Photo',
    tagline: 'Four shots, more moments to capture.',
    arrangement: '2 foto di kiri + 2 foto di kanan (4 foto berbeda)',
  },
  3: {
    count: 3,
    title: '3 Photo',
    tagline: 'A quick set of three shots. Make every pose count.',
    arrangement: '3 foto di kiri + 3 foto yang sama di kanan (6 slot, 3 foto)',
  },
};

/** Foto ke berapa yang mengisi sebuah slot frame. */
export function photoIndexOf(slot: { slot_index: number; photo_index?: number | null }): number {
  return slot.photo_index ?? slot.slot_index;
}

export function isPhotoCount(value: unknown): value is PhotoCount {
  return value === 3 || value === 4;
}

export function photoSlotNumbers(count: PhotoCount): number[] {
  return Array.from({ length: count }, (_, i) => i + 1);
}

/** Menebak jumlah foto dari nama file frame, mis. "birthday-3photo.png" atau "3 Foto Neon.png". */
export function inferPhotoCountFromName(fileName: string): PhotoCount {
  if (/(^|[^0-9])3[\s_-]?(photo|foto|pose|shot|strip)/i.test(fileName)) return 3;
  return 4;
}

export type SlotGeometry = Pick<
  FrameSlotConfig,
  | 'slot_index'
  | 'photo_index'
  | 'x_percent'
  | 'y_percent'
  | 'width_percent'
  | 'height_percent'
  | 'aspect_ratio'
>;

const LEFT_X = 7.2;
const RIGHT_X = 54.3;
const SLOT_W = 38.5;

/**
 * Posisi slot bawaan (persen dari kanvas 1200x1800).
 * - 4 foto: 2 kiri + 2 kanan, semuanya foto berbeda.
 * - 3 foto: 3 kiri + 3 kanan; kolom kanan memakai foto yang sama dengan kolom kiri.
 */
export function defaultSlotGeometry(count: PhotoCount): SlotGeometry[] {
  if (count === 3) {
    const rows = [5.0, 32.5, 60.0];
    const height = 25.0;
    const slots: SlotGeometry[] = [];
    rows.forEach((y, i) => {
      slots.push({
        slot_index: i + 1,
        photo_index: i + 1,
        x_percent: LEFT_X,
        y_percent: y,
        width_percent: SLOT_W,
        height_percent: height,
        aspect_ratio: '1:1',
      });
    });
    rows.forEach((y, i) => {
      slots.push({
        slot_index: i + 4,
        photo_index: i + 1,
        x_percent: RIGHT_X,
        y_percent: y,
        width_percent: SLOT_W,
        height_percent: height,
        aspect_ratio: '1:1',
      });
    });
    return slots;
  }

  const rows = [5.151, 48.135];
  const height = 36.9449;
  return [
    { slot_index: 1, photo_index: 1, x_percent: LEFT_X, y_percent: rows[0], width_percent: 38.4, height_percent: height, aspect_ratio: '3:4' },
    { slot_index: 2, photo_index: 2, x_percent: 54.6667, y_percent: rows[0], width_percent: 38.1333, height_percent: height, aspect_ratio: '3:4' },
    { slot_index: 3, photo_index: 3, x_percent: LEFT_X, y_percent: rows[1], width_percent: 38.4, height_percent: height, aspect_ratio: '3:4' },
    { slot_index: 4, photo_index: 4, x_percent: 54.6667, y_percent: rows[1], width_percent: 38.1333, height_percent: height, aspect_ratio: '3:4' },
  ];
}

export function buildDefaultSlots(count: PhotoCount, idPrefix = 'slot'): FrameSlotConfig[] {
  return defaultSlotGeometry(count).map((g) => ({
    id: `${idPrefix}-${g.slot_index}`,
    default_zoom: 1,
    offset_x: 0,
    offset_y: 0,
    rotation_deg: 0,
    ...g,
  }));
}
