import React, { useRef, useState } from 'react';
import { photoIndexOf } from '../../config/photoLayouts';

export interface PreviewSlot {
  slot_index: number;
  photo_index?: number | null;
  x_percent: number;
  y_percent: number;
  width_percent: number;
  height_percent: number;
}

export type SlotGeometryPatch = Partial<
  Pick<PreviewSlot, 'x_percent' | 'y_percent' | 'width_percent' | 'height_percent'>
>;

interface Props {
  frameUrl: string;
  canvasWidth: number;
  canvasHeight: number;
  slots: PreviewSlot[];
  selectedIndex: number | null;
  onSelect: (index: number) => void;
  onChange: (index: number, patch: SlotGeometryPatch) => void;
  disabled?: boolean;
}

// Warna per nomor foto, supaya slot yang memakai foto yang sama mudah dikenali.
const PHOTO_COLORS = ['#8B1232', '#4D674F', '#194765', '#382F29', '#B07A1F', '#6B4E8F'];

const MIN_SIZE = 4;
const round1 = (n: number) => Math.round(n * 10) / 10;
const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

type DragState = {
  mode: 'move' | 'resize';
  index: number;
  startX: number;
  startY: number;
  orig: { x: number; y: number; w: number; h: number };
} | null;

/**
 * Pratinjau visual posisi slot foto di atas gambar frame.
 * Slot digambar DI BAWAH frame (seperti hasil akhir), garis bantu DI ATAS frame agar bisa
 * dipilih, digeser, dan diubah ukurannya dengan mouse/sentuhan atau tombol panah.
 */
export const SlotLayoutPreview: React.FC<Props> = ({
  frameUrl,
  canvasWidth,
  canvasHeight,
  slots,
  selectedIndex,
  onSelect,
  onChange,
  disabled = false,
}) => {
  const boxRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<DragState>(null);
  const [showGuides, setShowGuides] = useState(true);
  const [dragging, setDragging] = useState(false);

  const selected = selectedIndex !== null ? slots[selectedIndex] : undefined;
  const selectedPhoto = selected ? photoIndexOf(selected) : null;

  const startDrag = (e: React.PointerEvent, index: number, mode: 'move' | 'resize') => {
    onSelect(index);
    if (disabled) return;
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    const s = slots[index];
    dragRef.current = {
      mode,
      index,
      startX: e.clientX,
      startY: e.clientY,
      orig: { x: s.x_percent, y: s.y_percent, w: s.width_percent, h: s.height_percent },
    };
    setDragging(true);
  };

  const handleMove = (e: React.PointerEvent) => {
    const drag = dragRef.current;
    const box = boxRef.current;
    if (!drag || !box) return;
    const rect = box.getBoundingClientRect();
    const dx = ((e.clientX - drag.startX) / rect.width) * 100;
    const dy = ((e.clientY - drag.startY) / rect.height) * 100;
    const { x, y, w, h } = drag.orig;

    if (drag.mode === 'move') {
      onChange(drag.index, {
        x_percent: round1(clamp(x + dx, 0, 100 - w)),
        y_percent: round1(clamp(y + dy, 0, 100 - h)),
      });
    } else {
      onChange(drag.index, {
        width_percent: round1(clamp(w + dx, MIN_SIZE, 100 - x)),
        height_percent: round1(clamp(h + dy, MIN_SIZE, 100 - y)),
      });
    }
  };

  const endDrag = () => {
    dragRef.current = null;
    setDragging(false);
  };

  const handleKey = (e: React.KeyboardEvent, index: number) => {
    if (disabled) return;
    const step = e.shiftKey ? 1 : 0.1;
    const s = slots[index];
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
    };
    const delta = moves[e.key];
    if (!delta) return;
    e.preventDefault();
    if (e.altKey) {
      onChange(index, {
        width_percent: round1(clamp(s.width_percent + delta[0], MIN_SIZE, 100 - s.x_percent)),
        height_percent: round1(clamp(s.height_percent + delta[1], MIN_SIZE, 100 - s.y_percent)),
      });
    } else {
      onChange(index, {
        x_percent: round1(clamp(s.x_percent + delta[0], 0, 100 - s.width_percent)),
        y_percent: round1(clamp(s.y_percent + delta[1], 0, 100 - s.height_percent)),
      });
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="font-bold">Pratinjau Slot</span>
        <label className="inline-flex items-center gap-1.5 font-semibold cursor-pointer select-none">
          <input
            type="checkbox"
            checked={showGuides}
            onChange={(e) => setShowGuides(e.target.checked)}
            className="accent-[#8B1232]"
          />
          Garis bantu
        </label>
      </div>

      <div
        ref={boxRef}
        onPointerMove={handleMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        className="relative w-full bg-[#E9ECE9] border-2 border-[#3D3D3F] overflow-hidden select-none touch-none"
        style={{ aspectRatio: `${canvasWidth || 1200} / ${canvasHeight || 1800}` }}
      >
        {/* Lapisan 1: foto contoh (di bawah frame, seperti hasil akhir) */}
        {slots.map((s) => {
          const photo = photoIndexOf(s);
          return (
            <div
              key={`photo-${s.slot_index}`}
              aria-hidden="true"
              className="absolute flex items-center justify-center text-[#E9ECE9] font-bold pointer-events-none"
              style={{
                left: `${s.x_percent}%`,
                top: `${s.y_percent}%`,
                width: `${s.width_percent}%`,
                height: `${s.height_percent}%`,
                background: PHOTO_COLORS[(photo - 1) % PHOTO_COLORS.length],
                fontSize: 'clamp(14px, 4.5cqw, 28px)',
              }}
            >
              <span className="opacity-90 text-2xl">{photo}</span>
            </div>
          );
        })}

        {/* Lapisan 2: gambar frame */}
        <img
          src={frameUrl}
          alt="Frame"
          draggable={false}
          className="absolute inset-0 w-full h-full pointer-events-none"
        />

        {/* Lapisan 3: garis bantu yang bisa digeser dan diubah ukurannya */}
        {slots.map((s, i) => {
          const isSelected = selectedIndex === i;
          const sharesPhoto = !isSelected && selectedPhoto !== null && photoIndexOf(s) === selectedPhoto;
          if (!showGuides && !isSelected) return null;
          return (
            <div
              key={`guide-${s.slot_index}`}
              role="button"
              tabIndex={0}
              aria-label={`Slot ${s.slot_index}, foto ${photoIndexOf(s)}`}
              onPointerDown={(e) => startDrag(e, i, 'move')}
              onKeyDown={(e) => handleKey(e, i)}
              onFocus={() => onSelect(i)}
              className={`absolute outline-none ${
                disabled ? 'cursor-default' : dragging && isSelected ? 'cursor-grabbing' : 'cursor-grab'
              } ${
                isSelected
                  ? 'border-[3px] border-dashed border-[#F2C94C] bg-[#F2C94C]/10 z-20'
                  : sharesPhoto
                  ? 'border-2 border-dashed border-[#F2C94C]/70 z-10'
                  : 'border-2 border-dashed border-white/80 z-10'
              }`}
              style={{
                left: `${s.x_percent}%`,
                top: `${s.y_percent}%`,
                width: `${s.width_percent}%`,
                height: `${s.height_percent}%`,
              }}
            >
              <span className="absolute left-0 top-0 bg-[#101014]/80 text-[#E9ECE9] text-[10px] font-bold px-1 leading-tight">
                #{s.slot_index}
              </span>
              {isSelected && !disabled && (
                <span
                  onPointerDown={(e) => startDrag(e, i, 'resize')}
                  title="Tarik untuk mengubah ukuran"
                  className="absolute -right-1.5 -bottom-1.5 w-4 h-4 bg-[#F2C94C] border-2 border-[#101014] cursor-nwse-resize"
                />
              )}
            </div>
          );
        })}
      </div>

      <div className="text-[11px] leading-snug text-[#3D3D3F] min-h-[2.5rem]">
        {selected ? (
          <>
            <strong className="text-[#101014]">
              Slot #{selected.slot_index} → Foto #{selectedPhoto}
            </strong>{' '}
            · x {selected.x_percent}% · y {selected.y_percent}% · {selected.width_percent}% ×{' '}
            {selected.height_percent}%
          </>
        ) : (
          'Klik sebuah slot untuk memilihnya.'
        )}
        {!disabled && (
          <div>
            Seret untuk memindah, tarik kotak kuning untuk mengubah ukuran. Panah = geser halus (Shift =
            lebih jauh, Alt + panah = ukuran).
          </div>
        )}
      </div>
    </div>
  );
};
