import JSZip from 'jszip';
import piexif from 'piexifjs';
import type { FFmpeg } from '@ffmpeg/ffmpeg';
import { CapturedSnap } from '../types/booth';
import { addStillImageTimeTrack } from './liveMovPatch';

/* -------------------------------------------------------------------------- */
/*  JPEG: Apple MakerNote ContentIdentifier                                    */
/* -------------------------------------------------------------------------- */

const u16 = (n: number) => String.fromCharCode((n >> 8) & 0xff, n & 0xff);
const u32 = (n: number) =>
  String.fromCharCode((n >>> 24) & 0xff, (n >>> 16) & 0xff, (n >>> 8) & 0xff, n & 0xff);

/**
 * Susun Apple MakerNote minimal yang hanya berisi tag 0x0011 (ContentIdentifier).
 * Layout (offset relatif terhadap awal "Apple iOS"):
 *   0  "Apple iOS\0"        10 byte
 *   10 versi 0x0001          2 byte
 *   12 "MM" (big-endian)     2 byte
 *   14 jumlah entry = 1      2 byte
 *   16 entry: tag 0x0011, tipe ASCII(2), count, offset nilai   12 byte
 *   28 pointer IFD berikutnya = 0                              4 byte
 *   32 UUID + "\0"          37 byte
 */
function buildAppleMakerNote(contentUuid: string): string {
  const value = `${contentUuid}\0`;
  const valueOffset = 32;
  return (
    'Apple iOS\0' +
    u16(1) +
    'MM' +
    u16(1) +
    u16(0x0011) +
    u16(2) +
    u32(value.length) +
    u32(valueOffset) +
    u32(0) +
    value
  );
}

export function injectAppleContentIdentifierIntoJpeg(jpegDataUrl: string, contentUuid: string): string {
  try {
    const exifObj = piexif.load(jpegDataUrl);
    if (!exifObj.Exif) {
      exifObj.Exif = {};
    }
    exifObj.Exif[piexif.ExifIFD.MakerNote] = buildAppleMakerNote(contentUuid);
    exifObj.Exif[piexif.ExifIFD.ImageUniqueID] = contentUuid.replace(/-/g, '');
    const exifBytes = piexif.dump(exifObj);
    return piexif.insert(exifBytes, jpegDataUrl);
  } catch (err) {
    console.warn('[livePhoto] gagal menyisipkan ContentIdentifier ke JPEG', err);
    return jpegDataUrl;
  }
}

/* -------------------------------------------------------------------------- */
/*  MOV: transcode di browser dengan ffmpeg.wasm                               */
/* -------------------------------------------------------------------------- */

const FFMPEG_CORE_BASE = 'https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.10/dist/esm';

let ffmpegPromise: Promise<FFmpeg> | null = null;
let queue: Promise<unknown> = Promise.resolve();
const movCache = new Map<string, Blob>();

const FFMPEG_LOAD_TIMEOUT_MS = 45_000;

async function getFFmpeg(): Promise<FFmpeg> {
  if (!ffmpegPromise) {
    const load = (async () => {
      const [{ FFmpeg: FFmpegClass }, { toBlobURL }] = await Promise.all([
        import('@ffmpeg/ffmpeg'),
        import('@ffmpeg/util'),
      ]);
      const ff = new FFmpegClass();
      await ff.load({
        coreURL: await toBlobURL(`${FFMPEG_CORE_BASE}/ffmpeg-core.js`, 'text/javascript'),
        wasmURL: await toBlobURL(`${FFMPEG_CORE_BASE}/ffmpeg-core.wasm`, 'application/wasm'),
      });
      return ff;
    })();

    // Jika CDN tidak terjangkau, jangan menahan penyimpanan sesi: menyerah dan lanjut tanpa MOV.
    const timeout = new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('Memuat ffmpeg terlalu lama.')), FFMPEG_LOAD_TIMEOUT_MS)
    );
    ffmpegPromise = Promise.race([load, timeout]).catch((err) => {
      ffmpegPromise = null;
      throw err;
    });
  }
  return ffmpegPromise;
}

/** Argumen ffmpeg untuk menghasilkan .mov H.264 + metadata QuickTime content identifier. */
export function buildLiveMovArgs(
  input: string,
  output: string,
  contentUuid: string,
  mirrored: boolean
): string[] {
  const filters = [mirrored ? 'hflip' : null, 'scale=w=min(1280\\,iw):h=-2'].filter(Boolean).join(',');
  return [
    '-i', input,
    '-vf', filters,
    '-r', '30',
    '-c:v', 'libx264',
    '-preset', 'ultrafast',
    '-crf', '23',
    '-pix_fmt', 'yuv420p',
    '-c:a', 'aac',
    '-b:a', '128k',
    '-movflags', 'use_metadata_tags',
    '-metadata', `com.apple.quicktime.content.identifier=${contentUuid}`,
    '-f', 'mov',
    output,
  ];
}

/**
 * Ubah klip MediaRecorder (webm/mp4) menjadi .mov H.264 yang membawa
 * com.apple.quicktime.content.identifier = UUID yang sama dengan JPEG-nya.
 * Hasil di-cache per UUID supaya tidak diproses dua kali.
 */
export function transcodeClipToLiveMov(
  clip: Blob,
  contentUuid: string,
  mirrored: boolean,
  stillTimeSec?: number
): Promise<Blob> {
  const cached = movCache.get(contentUuid);
  if (cached) return Promise.resolve(cached);

  const job = queue.then(async () => {
    const again = movCache.get(contentUuid);
    if (again) return again;

    const ff = await getFFmpeg();
    const ext = clip.type.includes('mp4') ? 'mp4' : 'webm';
    const input = `in_${contentUuid}.${ext}`;
    const output = `out_${contentUuid}.mov`;

    await ff.writeFile(input, new Uint8Array(await clip.arrayBuffer()));
    try {
      const code = await ff.exec(buildLiveMovArgs(input, output, contentUuid, mirrored));
      if (code !== 0) throw new Error(`ffmpeg keluar dengan kode ${code}`);
      const data = (await ff.readFile(output)) as Uint8Array;
      // Tandai detik foto diam seperti pada Live Photo asli (jika gagal, pakai berkas apa adanya).
      const withStill =
        typeof stillTimeSec === 'number' && Number.isFinite(stillTimeSec)
          ? addStillImageTimeTrack(data, stillTimeSec)
          : null;
      const mov = new Blob([(withStill ?? data) as unknown as BlobPart], { type: 'video/quicktime' });
      movCache.set(contentUuid, mov);
      return mov;
    } finally {
      await ff.deleteFile(input).catch(() => undefined);
      await ff.deleteFile(output).catch(() => undefined);
    }
  });

  queue = job.catch(() => undefined);
  return job;
}

/**
 * Mulai mengonversi klip di latar belakang (sambil pengguna mengedit) supaya saat
 * menyimpan, hasilnya sudah siap di cache. Error diabaikan; ditangani saat ekspor.
 */
export function prefetchLiveMovs(snaps: CapturedSnap[]): void {
  for (const snap of snaps) {
    if (!snap.liveVideoBlob) continue;
    void transcodeClipToLiveMov(
      snap.liveVideoBlob,
      snap.liveContentUuid,
      Boolean(snap.liveMirrored),
      snap.liveStillTimeSec
    ).catch(() => undefined);
  }
}

/* -------------------------------------------------------------------------- */
/*  ZIP berisi pasangan JPG + MOV                                              */
/* -------------------------------------------------------------------------- */

export interface LiveBundleOptions {
  onProgress?: (done: number, total: number) => void;
}

export async function buildAppleLivePhotoBundle(
  snaps: CapturedSnap[],
  options: LiveBundleOptions = {}
): Promise<Blob> {
  const zip = new JSZip();
  const withClip = snaps.filter((s) => s.liveVideoBlob).length;
  let done = 0;
  const failed: string[] = [];
  options.onProgress?.(0, withClip);

  for (const snap of snaps) {
    const id = snap.slotIndex.toString().padStart(2, '0');
    const pairedJpegDataUrl = injectAppleContentIdentifierIntoJpeg(
      snap.stillDataUrl,
      snap.liveContentUuid
    );
    const jpegBase64 = pairedJpegDataUrl.split(',')[1];
    zip.file(`IMG_VARADAYSE_${id}.JPG`, jpegBase64, { base64: true });

    if (snap.liveVideoBlob) {
      try {
        const mov = await transcodeClipToLiveMov(
          snap.liveVideoBlob,
          snap.liveContentUuid,
          Boolean(snap.liveMirrored),
          snap.liveStillTimeSec
        );
        zip.file(`IMG_VARADAYSE_${id}.MOV`, mov);
      } catch (err) {
        console.warn(`[livePhoto] transcode foto ${id} gagal`, err);
        failed.push(id);
      }
      done += 1;
      options.onProgress?.(done, withClip);
    }
  }

  const lines = [
    'VARADAYSE PHOTOBOOTH — APPLE LIVE PHOTO PACKAGE',
    '===============================================',
    'Satu Live Photo = SEPASANG file: foto (.JPG) + video (.MOV) dengan ID yang sama.',
    'Contoh: IMG_VARADAYSE_01.JPG + IMG_VARADAYSE_01.MOV. Apple Photos hanya menggabungkannya',
    'menjadi Live Photo jika KEDUA file diimpor BERSAMAAN.',
    '',
    'Cara yang disarankan:',
    '1. Mac: ekstrak ZIP, buka Photos -> File -> Import, lalu pilih JPG dan MOV sekaligus.',
    '2. AirDrop: ekstrak ZIP, pilih JPG + MOV pasangannya sekaligus, lalu AirDrop ke Mac/iPhone/iPad.',
    '3. iCloud.com -> Photos -> Upload: pilih JPG + MOV pasangannya sekaligus.',
    '',
    'Catatan: jika file disimpan satu per satu ("Save Image" / "Save Video") atau lewat',
    '"Save 2 Items" dari aplikasi Files, iOS biasanya menyimpannya sebagai satu foto dan satu',
    'video terpisah, bukan Live Photo.',
  ];
  if (failed.length > 0) {
    lines.push('', `Catatan: video untuk foto ${failed.join(', ')} gagal diproses, jadi hanya berisi JPG (bukan Live Photo).`);
  }
  zip.file('CARA_IMPOR_APPLE_PHOTOS.txt', lines.join('\n'));

  return zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
}
