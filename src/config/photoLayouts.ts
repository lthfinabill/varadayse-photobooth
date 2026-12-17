import { FrameSlotConfig, PhotoCount } from '../types/booth';

/** Urutan tampil di halaman pilihan dan di panel admin. */
export const PHOTO_COUNTS: PhotoCount[] = [4, 3, 6, 1];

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
  6: {
    count: 6,
    title: '6 Photo',
    tagline: 'Six shots, the full story of the moment.',
    arrangement: '3 foto di kiri + 3 foto di kanan (6 foto berbeda)',
  },
  1: {
    count: 1,
    title: '1 Photo',
    tagline: 'One single shot. Make it your best.',
    arrangement: '1 foto besar di tengah frame',
  },
};

/** Foto ke berapa yang mengisi sebuah slot frame. */
export function photoIndexOf(slot: { slot_index: number; photo_index?: number | null }): number {
  return slot.photo_index ?? slot.slot_index;
}

export function isPhotoCount(value: unknown): value is PhotoCount {
  return value === 1 || value === 3 || value === 4 || value === 6;
}

export function photoSlotNumbers(count: PhotoCount): number[] {
  return Array.from({ length: count }, (_, i) => i + 1);
}

/** Menebak jumlah foto dari nama file frame, mis. "birthday-3photo.png", "6 Foto Neon.png", atau "1-photo.png". */
export function inferPhotoCountFromName(fileName: string): PhotoCount {
  for (const count of [1, 3, 6] as PhotoCount[]) {
    if (new RegExp(`(^|[^0-9])${count}[\\s_-]?(photo|foto|pose|shot|strip)`, 'i').test(fileName)) {
      return count;
    }
  }
  return 4;
}

/** Sisi (kiri/kanan) sebuah slot pada layout dua kolom; null jika layout tidak dua kolom. */
export function slotSideLabel(count: PhotoCount, slotIndex: number): 'kiri' | 'kanan' | null {
  if (count === 1) return null;
  if (count === 3) return slotIndex <= 3 ? 'kiri' : 'kanan'; // 1-3 kolom kiri, 4-6 kolom kanan
  return slotIndex % 2 === 1 ? 'kiri' : 'kanan'; // urut per baris: kiri, kanan, kiri, kanan ...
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
  if (count === 1) {
    return [
      {
        slot_index: 1,
        photo_index: 1,
        x_percent: LEFT_X,
        y_percent: 5.0,
        width_percent: 85.6,
        height_percent: 66.0,
        aspect_ratio: '1:1',
      },
    ];
  }

  if (count === 6) {
    // 3 baris x 2 kolom, urut per baris: foto 1 kiri, foto 2 kanan, foto 3 kiri, ...
    const rows6 = [5.0, 32.5, 60.0];
    const slots6: SlotGeometry[] = [];
    rows6.forEach((y, row) => {
      [LEFT_X, RIGHT_X].forEach((x, col) => {
        const n = row * 2 + col + 1;
        slots6.push({
          slot_index: n,
          photo_index: n,
          x_percent: x,
          y_percent: y,
          width_percent: SLOT_W,
          height_percent: 25.0,
          aspect_ratio: '1:1',
        });
      });
    });
    return slots6;
  }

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
