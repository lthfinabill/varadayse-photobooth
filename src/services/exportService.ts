import { photoIndexOf } from '../config/photoLayouts';
import { CapturedSnap, FrameAsset, PlacedSticker, SlotTransform } from '../types/booth';

export async function renderHighResComposite(params: {
  snaps: CapturedSnap[];
  frame: FrameAsset;
  cssFilter: string;
  slotTransforms: Record<number, SlotTransform>;
  stickers: PlacedSticker[];
}): Promise<{ dataUrl: string; blob: Blob }> {
  const { snaps, frame, cssFilter, slotTransforms, stickers } = params;
  const canvas = document.createElement('canvas');
  canvas.width = frame.canvas_width || 1200;
  canvas.height = frame.canvas_height || 1800;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#E9ECE9';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const loadImg = (src: string) =>
    new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = src;
    });

  // 1. Gambar foto dengan filter (HANYA foto yang kena filter)
  for (const slot of frame.slots) {
    // Beberapa slot bisa memakai foto yang sama (frame 3 foto: kolom kiri dan kanan).
    const photoIdx = photoIndexOf(slot);
    const snap = snaps.find((s) => s.slotIndex === photoIdx);
    if (!snap) continue;

    const img = await loadImg(snap.stillDataUrl);
    const transform = slotTransforms[photoIdx] ?? {
      zoom: slot.default_zoom || 1,
      offsetX: slot.offset_x || 0,
      offsetY: slot.offset_y || 0,
    };

    const rx = (slot.x_percent / 100) * canvas.width;
    const ry = (slot.y_percent / 100) * canvas.height;
    const rw = (slot.width_percent / 100) * canvas.width;
    const rh = (slot.height_percent / 100) * canvas.height;

    ctx.save();
    ctx.beginPath();
    ctx.rect(rx, ry, rw, rh);
    ctx.clip();

    ctx.filter = cssFilter === 'none' ? 'none' : cssFilter;

    const baseScale = Math.max(rw / img.width, rh / img.height) * transform.zoom;
    const drawW = img.width * baseScale;
    const drawH = img.height * baseScale;
    const dx = rx + (rw - drawW) / 2 + transform.offsetX;
    const dy = ry + (rh - drawH) / 2 + transform.offsetY;

    ctx.drawImage(img, dx, dy, drawW, drawH);
    ctx.restore();
  }

  // 2. Gambar Frame PNG di atas foto TANPA filter
  ctx.filter = 'none';
  const frameImg = await loadImg(frame.image_url);
  ctx.drawImage(frameImg, 0, 0, canvas.width, canvas.height);

  // 3. Gambar Stiker & Tanda Tangan TANPA filter
  for (const st of stickers) {
    const stImg = await loadImg(st.src);
    ctx.save();
    ctx.translate(st.x + st.width / 2, st.y + st.height / 2);
    ctx.rotate((st.rotation * Math.PI) / 180);
    ctx.drawImage(stImg, -st.width / 2, -st.height / 2, st.width, st.height);
    ctx.restore();
  }

  const dataUrl = canvas.toDataURL('image/png', 1.0);
  const blob = await new Promise<Blob>((resolve) =>
    canvas.toBlob((b) => resolve(b!), 'image/png', 1.0)
  );

  return { dataUrl, blob };
}
