import GIF from 'gif.js';
import { CapturedSnap } from '../types/booth';

export async function generateSessionGif(
  snaps: CapturedSnap[],
  cssFilter: string,
  fps = 2.5
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const gif = new GIF({
      workers: 2,
      quality: 8,
      width: 720,
      height: 960,
      workerScript: 'https://cdn.jsdelivr.net/npm/gif.js@0.2.0/dist/gif.worker.js',
    });

    const canvas = document.createElement('canvas');
    canvas.width = 720;
    canvas.height = 960;
    const ctx = canvas.getContext('2d')!;

    Promise.all(
      snaps.map(
        (s) =>
          new Promise<HTMLImageElement>((res) => {
            const img = new Image();
            img.onload = () => res(img);
            img.src = s.stillDataUrl;
          })
      )
    )
      .then((images) => {
        for (const img of images) {
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          ctx.filter = cssFilter === 'none' ? 'none' : cssFilter;

          const targetRatio = 720 / 960;
          const srcRatio = img.width / img.height;
          let sx = 0,
            sy = 0,
            sw = img.width,
            sh = img.height;
          if (srcRatio > targetRatio) {
            sw = img.height * targetRatio;
            sx = (img.width - sw) / 2;
          } else {
            sh = img.width / targetRatio;
            sy = (img.height - sh) / 2;
          }
          ctx.drawImage(img, sx, sy, sw, sh, 0, 0, 720, 960);
          gif.addFrame(ctx, { copy: true, delay: Math.round(1000 / fps) });
        }

        gif.on('finished', (blob: Blob) => resolve(blob));
        gif.render();
      })
      .catch(reject);
  });
}
