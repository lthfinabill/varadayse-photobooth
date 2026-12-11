import JSZip from 'jszip';
import piexif from 'piexifjs';
import { CapturedSnap } from '../types/booth';

export function injectAppleContentIdentifierIntoJpeg(jpegDataUrl: string, contentUuid: string): string {
  try {
    const exifObj = piexif.load(jpegDataUrl);
    if (!exifObj.Exif) {
      exifObj.Exif = {};
    }
    const appleMakerNote = `Apple iOS\0\0\x01MM\0\x01\0\x11\0\x02\0\0\0${String.fromCharCode(
      contentUuid.length + 1
    )}\0\0\0\x1a${contentUuid}\0`;

    exifObj.Exif[piexif.ExifIFD.MakerNote] = appleMakerNote;
    exifObj.Exif[piexif.ExifIFD.ImageUniqueID] = contentUuid.replace(/-/g, '');
    const exifBytes = piexif.dump(exifObj);
    return piexif.insert(exifBytes, jpegDataUrl);
  } catch {
    return jpegDataUrl;
  }
}

export async function buildAppleLivePhotoBundle(
  snaps: CapturedSnap[],
  serverTranscodedMovUrls?: Record<number, string>
): Promise<Blob> {
  const zip = new JSZip();

  for (const snap of snaps) {
    const id = snap.slotIndex.toString().padStart(2, '0');
    const pairedJpegDataUrl = injectAppleContentIdentifierIntoJpeg(
      snap.stillDataUrl,
      snap.liveContentUuid
    );
    const jpegBase64 = pairedJpegDataUrl.split(',')[1];
    zip.file(`IMG_VARADAY6E_${id}.JPG`, jpegBase64, { base64: true });

    if (serverTranscodedMovUrls?.[snap.slotIndex]) {
      const res = await fetch(serverTranscodedMovUrls[snap.slotIndex]);
      const movBlob = await res.blob();
      zip.file(`IMG_VARADAY6E_${id}.MOV`, movBlob);
    } else if (snap.liveVideoBlob) {
      zip.file(`IMG_VARADAY6E_${id}.MOV`, snap.liveVideoBlob);
    }
  }

  zip.file(
    'CARA_IMPOR_APPLE_PHOTOS.txt',
    [
      'VARADAY6E PHOTOBOOTH — APPLE LIVE PHOTO PACKAGE',
      '===============================================',
      'Setiap foto memiliki pasangan file dengan ContentIdentifier UUID yang identik:',
      '- IMG_VARADAY6E_01.JPG + IMG_VARADAY6E_01.MOV (dan seterusnya)',
      '',
      'Cara Menyimpan ke Apple Photos (iPhone / iPad / Mac):',
      '1. Ekstrak file ZIP ini di aplikasi Files (iOS) atau Finder (macOS).',
      '2. Pilih kedua file pasangan (.JPG dan .MOV) secara bersamaan.',
      '3. Ketuk Share -> Save 2 Items (atau AirDrop ke iPhone).',
      '4. Buka aplikasi Apple Photos: sistem iOS otomatis menggabungkan pasangan tersebut menjadi Live Photo asli.',
    ].join('\n')
  );

  return zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
}
