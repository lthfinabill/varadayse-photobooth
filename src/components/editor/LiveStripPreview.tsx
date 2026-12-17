import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Stage, Layer, Image as KonvaImage, Rect, Group, Transformer } from 'react-konva';
import Konva from 'konva';
import { photoIndexOf } from '../../config/photoLayouts';
import { CapturedSnap, FrameAsset, PlacedSticker, SlotTransform } from '../../types/booth';

function useLoadedImage(src?: string) {
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  useEffect(() => {
    if (!src) {
      setImg(null);
      return;
    }
    let active = true;
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.onload = () => {
      if (active) setImg(image);
    };
    image.src = src;
    return () => {
      active = false;
    };
  }, [src]);
  return img;
}

/**
 * Merender gambar mentah ke offscreen canvas dengan CSS filter sehingga
 * HANYA foto yang terkena filter, sedangkan Frame PNG dan Stiker tetap bersih.
 * Jika filter 'none', mengembalikan HTMLImageElement langsung agar tampil instan.
 */
function useFilteredSnapSource(
  src: string | undefined,
  cssFilter: string
): HTMLImageElement | HTMLCanvasElement | null {
  const rawImg = useLoadedImage(src);
  const [filteredCanvas, setFilteredCanvas] = useState<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!rawImg || !cssFilter || cssFilter === 'none') {
      setFilteredCanvas(null);
      return;
    }
    const c = document.createElement('canvas');
    c.width = rawImg.naturalWidth || rawImg.width || 960;
    c.height = rawImg.naturalHeight || rawImg.height || 720;
    const ctx = c.getContext('2d');
    if (ctx) {
      ctx.filter = cssFilter;
      ctx.drawImage(rawImg, 0, 0, c.width, c.height);
      setFilteredCanvas(c);
    }
  }, [rawImg, cssFilter]);

  if (!rawImg) return null;
  if (!cssFilter || cssFilter === 'none') return rawImg;
  return filteredCanvas || rawImg;
}

interface LiveStripPreviewProps {
  snaps: CapturedSnap[];
  frame: FrameAsset;
  cssFilter: string;
  livePhotoEnabled: boolean;
  slotTransforms: Record<number, SlotTransform>;
  onUpdateSlotTransform?: (slotIndex: number, partial: Partial<SlotTransform>) => void;
  activeSlotForAdjust?: number;
  onSelectSlot?: (slotIndex: number) => void;
  placedStickers: PlacedSticker[];
  onUpdateStickers?: (next: PlacedSticker[]) => void;
  selectedStickerUid?: string | null;
  onSelectSticker?: (uid: string | null) => void;
  previewScale?: number;
  interactive?: boolean;
}

export const LiveStripPreview: React.FC<LiveStripPreviewProps> = ({
  snaps,
  frame,
  cssFilter,
  livePhotoEnabled,
  slotTransforms,
  onUpdateSlotTransform,
  activeSlotForAdjust,
  onSelectSlot,
  placedStickers,
  onUpdateStickers,
  selectedStickerUid,
  onSelectSticker,
  previewScale = 0.25,
  interactive = true,
}) => {
  const layerRef = useRef<Konva.Layer | null>(null);
  const frameImg = useLoadedImage(frame.image_url);

  const snap1 = snaps.find((s) => s.slotIndex === 1) ?? snaps[0];
  const snap2 = snaps.find((s) => s.slotIndex === 2) ?? snaps[1];
  const snap3 = snaps.find((s) => s.slotIndex === 3) ?? snaps[2];
  const snap4 = snaps.find((s) => s.slotIndex === 4) ?? snaps[3];
  const snap5 = snaps.find((s) => s.slotIndex === 5) ?? snaps[4];
  const snap6 = snaps.find((s) => s.slotIndex === 6) ?? snaps[5];

  const src1 = useFilteredSnapSource(snap1?.stillDataUrl, cssFilter);
  const src2 = useFilteredSnapSource(snap2?.stillDataUrl, cssFilter);
  const src3 = useFilteredSnapSource(snap3?.stillDataUrl, cssFilter);
  const src4 = useFilteredSnapSource(snap4?.stillDataUrl, cssFilter);
  const src5 = useFilteredSnapSource(snap5?.stillDataUrl, cssFilter);
  const src6 = useFilteredSnapSource(snap6?.stillDataUrl, cssFilter);

  const stillSources = useMemo(
    () => [src1, src2, src3, src4, src5, src6],
    [src1, src2, src3, src4, src5, src6]
  );

  // Video live photo yang hanya diaktifkan setelah frame video benar-benar siap digambar
  const [readyVideoCanvases, setReadyVideoCanvases] = useState<Record<number, HTMLCanvasElement>>({});

  useEffect(() => {
    if (!livePhotoEnabled) {
      setReadyVideoCanvases({});
      return;
    }

    const hiddenHost = document.createElement('div');
    hiddenHost.style.cssText =
      'position:fixed;left:-9999px;top:-9999px;width:2px;height:2px;opacity:0;pointer-events:none;overflow:hidden;';
    document.body.appendChild(hiddenHost);

    const entries: Array<{
      slotIndex: number;
      video: HTMLVideoElement;
      canvas: HTMLCanvasElement;
      url: string;
      mirrored: boolean;
      hasDrawn: boolean;
    }> = [];

    for (const snap of snaps) {
      if (!snap.liveVideoBlob || snap.liveVideoBlob.size === 0) continue;
      const url = URL.createObjectURL(snap.liveVideoBlob);
      const video = document.createElement('video');
      video.src = url;
      video.muted = true;
      video.loop = true;
      video.playsInline = true;
      video.autoplay = true;
      video.preload = 'auto';
      hiddenHost.appendChild(video);

      const canvas = document.createElement('canvas');
      canvas.width = snap.width || 960;
      canvas.height = snap.height || 720;

      const entry = {
        slotIndex: snap.slotIndex,
        video,
        canvas,
        url,
        // Foto diam kamera depan dicerminkan, klip videonya tidak: samakan di sini.
        mirrored: Boolean(snap.liveMirrored),
        hasDrawn: false,
      };
      entries.push(entry);

      video.addEventListener('loadeddata', () => {
        video.play().catch(() => {});
      });
      // Klip hasil MediaRecorder kadang tidak punya durasi, jadi `loop` saja tidak selalu andal.
      video.addEventListener('ended', () => {
        video.currentTime = 0;
        video.play().catch(() => {});
      });
      video.addEventListener('error', () => {
        console.warn(`[livePhoto] klip foto ${snap.slotIndex} tidak bisa diputar`, video.error);
      });
      video.play().catch(() => {});
    }

    if (entries.length === 0) {
      hiddenHost.remove();
      return;
    }

    let anim: Konva.Animation | null = null;
    if (layerRef.current) {
      anim = new Konva.Animation(() => {
        let newlyReady = false;
        for (const item of entries) {
          if (item.video.readyState >= 2 && item.video.videoWidth > 0) {
            const ctx = item.canvas.getContext('2d');
            if (ctx) {
              ctx.clearRect(0, 0, item.canvas.width, item.canvas.height);
              ctx.save();
              if (item.mirrored) {
                ctx.translate(item.canvas.width, 0);
                ctx.scale(-1, 1);
              }
              ctx.filter = !cssFilter || cssFilter === 'none' ? 'none' : cssFilter;
              ctx.drawImage(item.video, 0, 0, item.canvas.width, item.canvas.height);
              ctx.restore();
              if (!item.hasDrawn) {
                item.hasDrawn = true;
                newlyReady = true;
              }
            }
          }
        }
        if (newlyReady) {
          const nextMap: Record<number, HTMLCanvasElement> = {};
          for (const item of entries) {
            if (item.hasDrawn) nextMap[item.slotIndex] = item.canvas;
          }
          setReadyVideoCanvases(nextMap);
        }
      }, layerRef.current);
      anim.start();
    }

    return () => {
      anim?.stop();
      setReadyVideoCanvases({});
      for (const item of entries) {
        item.video.pause();
        URL.revokeObjectURL(item.url);
      }
      hiddenHost.remove();
    };
  }, [livePhotoEnabled, snaps, cssFilter]);

  const stageW = Math.round(frame.canvas_width * previewScale);
  const stageH = Math.round(frame.canvas_height * previewScale);

  return (
    <div className="relative inline-block">
      {livePhotoEnabled && snaps.some((s) => Boolean(s.liveVideoBlob)) && (
        <div className="absolute top-2 left-2 z-20 bg-[#101014]/75 text-[#E9ECE9] px-2 py-0.5 rounded-full text-[10px] font-bold tracking-wider flex items-center gap-1 pointer-events-none">
          <span className="w-1.5 h-1.5 rounded-full bg-[#4D674F] animate-ping" />
          <span>LIVE</span>
        </div>
      )}

      <Stage
        width={stageW}
        height={stageH}
        scaleX={previewScale}
        scaleY={previewScale}
        onMouseDown={(e) => {
          if (interactive && e.target === e.target.getStage()) {
            onSelectSticker?.(null);
          }
        }}
        onTouchStart={(e) => {
          if (interactive && e.target === e.target.getStage()) {
            onSelectSticker?.(null);
          }
        }}
      >
        <Layer ref={layerRef}>
          <Rect width={frame.canvas_width} height={frame.canvas_height} fill="#E9ECE9" />

          {/* Lapisan 1: Foto (Still selalu muncul sebagai dasar, Live Video melapisi saat frame siap) */}
          {frame.slots.map((slot) => {
            // Beberapa slot bisa memakai foto yang sama (frame 3 foto: kolom kiri dan kanan).
            const photoIdx = photoIndexOf(slot);
            const snap = snaps.find((s) => s.slotIndex === photoIdx) ?? snaps[photoIdx - 1];
            const stillEl = stillSources[photoIdx - 1];
            const liveEl =
              livePhotoEnabled && snap ? readyVideoCanvases[snap.slotIndex] : undefined;
            const activeSource = liveEl || stillEl;

            if (!activeSource) return null;

            const tr = slotTransforms[photoIdx] ?? {
              zoom: slot.default_zoom || 1,
              offsetX: slot.offset_x || 0,
              offsetY: slot.offset_y || 0,
            };

            const rx = (slot.x_percent / 100) * frame.canvas_width;
            const ry = (slot.y_percent / 100) * frame.canvas_height;
            const rw = (slot.width_percent / 100) * frame.canvas_width;
            const rh = (slot.height_percent / 100) * frame.canvas_height;

            const srcW =
              (activeSource as HTMLImageElement).naturalWidth || activeSource.width || 960;
            const srcH =
              (activeSource as HTMLImageElement).naturalHeight || activeSource.height || 720;
            const scale = Math.max(rw / srcW, rh / srcH) * tr.zoom;
            const drawW = srcW * scale;
            const drawH = srcH * scale;
            const baseCenteredX = rx + (rw - drawW) / 2;
            const baseCenteredY = ry + (rh - drawH) / 2;

            return (
              <Group
                key={slot.slot_index}
                clipX={rx}
                clipY={ry}
                clipWidth={rw}
                clipHeight={rh}
                onClick={() => interactive && onSelectSlot?.(photoIdx)}
                onTap={() => interactive && onSelectSlot?.(photoIdx)}
              >
                <KonvaImage
                  image={activeSource}
                  x={baseCenteredX + tr.offsetX}
                  y={baseCenteredY + tr.offsetY}
                  width={drawW}
                  height={drawH}
                  draggable={interactive}
                  onDragStart={() => {
                    onSelectSlot?.(photoIdx);
                    if (tr.zoom <= 1.01 && onUpdateSlotTransform) {
                      onUpdateSlotTransform(photoIdx, { zoom: 1.08 });
                    }
                  }}
                  onDragMove={(e) => {
                    if (!onUpdateSlotTransform) return;
                    const maxPanX = Math.max(120, Math.abs(drawW - rw) / 2 + 80);
                    const maxPanY = Math.max(120, Math.abs(drawH - rh) / 2 + 80);
                    const rawOffsetX = e.target.x() - baseCenteredX;
                    const rawOffsetY = e.target.y() - baseCenteredY;
                    const clampedX = Math.max(-maxPanX, Math.min(maxPanX, rawOffsetX));
                    const clampedY = Math.max(-maxPanY, Math.min(maxPanY, rawOffsetY));
                    e.target.x(baseCenteredX + clampedX);
                    e.target.y(baseCenteredY + clampedY);
                    onUpdateSlotTransform(photoIdx, {
                      offsetX: Math.round(clampedX),
                      offsetY: Math.round(clampedY),
                    });
                  }}
                />
              </Group>
            );
          })}

          {/* Lapisan 2: Frame PNG Transparan (TIDAK PERNAH TERKENA FILTER) */}
          {frameImg && (
            <KonvaImage
              image={frameImg}
              width={frame.canvas_width}
              height={frame.canvas_height}
              listening={false}
            />
          )}

          {/* Indikator Visual Slot Aktif saat di Editor */}
          {interactive &&
            activeSlotForAdjust &&
            frame.slots
              .filter((s) => photoIndexOf(s) === activeSlotForAdjust)
              .map((slot) => (
                <Rect
                  key={`outline-${slot.slot_index}`}
                  x={(slot.x_percent / 100) * frame.canvas_width}
                  y={(slot.y_percent / 100) * frame.canvas_height}
                  width={(slot.width_percent / 100) * frame.canvas_width}
                  height={(slot.height_percent / 100) * frame.canvas_height}
                  stroke="#8B1232"
                  strokeWidth={6}
                  dash={[16, 10]}
                  listening={false}
                />
              ))}

          {/* Lapisan 3: Stiker & Tanda Tangan Digital (TIDAK TERKENA FILTER) */}
          {placedStickers.map((st) => (
            <DraggableStickerNode
              key={st.uid}
              sticker={st}
              interactive={interactive}
              isSelected={interactive && selectedStickerUid === st.uid}
              onSelect={() => interactive && onSelectSticker?.(st.uid)}
              onChange={(updated) =>
                onUpdateStickers?.(
                  placedStickers.map((item) => (item.uid === st.uid ? updated : item))
                )
              }
            />
          ))}
        </Layer>
      </Stage>
    </div>
  );
};

const DraggableStickerNode: React.FC<{
  sticker: PlacedSticker;
  interactive: boolean;
  isSelected: boolean;
  onSelect: () => void;
  onChange: (next: PlacedSticker) => void;
}> = ({ sticker, interactive, isSelected, onSelect, onChange }) => {
  const shapeRef = useRef<any>(null);
  const trRef = useRef<any>(null);
  const img = useLoadedImage(sticker.src);

  useEffect(() => {
    if (isSelected && trRef.current && shapeRef.current) {
      trRef.current.nodes([shapeRef.current]);
      trRef.current.getLayer()?.batchDraw();
    }
  }, [isSelected]);

  if (!img) return null;

  return (
    <>
      <KonvaImage
        ref={shapeRef}
        image={img}
        x={sticker.x}
        y={sticker.y}
        width={sticker.width}
        height={sticker.height}
        rotation={sticker.rotation}
        draggable={interactive}
        onClick={onSelect}
        onTap={onSelect}
        onDragEnd={(e) => onChange({ ...sticker, x: e.target.x(), y: e.target.y() })}
        onTransformEnd={() => {
          const node = shapeRef.current;
          const scaleX = node.scaleX();
          const scaleY = node.scaleY();
          node.scaleX(1);
          node.scaleY(1);
          onChange({
            ...sticker,
            x: node.x(),
            y: node.y(),
            rotation: node.rotation(),
            width: Math.max(40, node.width() * scaleX),
            height: Math.max(40, node.height() * scaleY),
          });
        }}
      />
      {isSelected && (
        <Transformer
          ref={trRef}
          rotateEnabled
          enabledAnchors={['top-left', 'top-right', 'bottom-left', 'bottom-right']}
        />
      )}
    </>
  );
};
