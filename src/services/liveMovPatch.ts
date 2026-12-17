/**
 * Menambahkan track metadata `com.apple.quicktime.still-image-time` ke file .mov,
 * seperti pada video Live Photo asli dari iPhone. Track ini menandai di detik keberapa
 * foto diam diambil. Struktur box-nya mengikuti video Live Photo asli (diperiksa dengan
 * exiftool dan ffprobe).
 *
 * Hanya mendukung berkas dengan `moov` di akhir file (hasil ffmpeg tanpa faststart);
 * untuk layout lain fungsi mengembalikan null dan berkas asli dipakai apa adanya.
 */

const enc = new TextEncoder();

const u8 = (...n: number[]) => new Uint8Array(n);
const u16 = (n: number) => u8((n >>> 8) & 255, n & 255);
const u32 = (n: number) => u8((n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255);
const str = (s: string) => enc.encode(s);

function concat(...parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((sum, p) => sum + p.length, 0));
  let pos = 0;
  for (const p of parts) {
    out.set(p, pos);
    pos += p.length;
  }
  return out;
}

function box(type: string | Uint8Array, ...payload: Uint8Array[]): Uint8Array {
  const body = concat(...payload);
  return concat(u32(8 + body.length), typeof type === 'string' ? str(type) : type, body);
}

const fullBox = (type: string, version: number, flags: number, ...payload: Uint8Array[]) =>
  box(type, u8(version, (flags >>> 16) & 255, (flags >>> 8) & 255, flags & 255), ...payload);

const pascal = (s: string) => concat(u8(s.length), str(s));

interface Atom {
  type: string;
  start: number;
  size: number;
  header: number;
}

function readAtoms(buf: Uint8Array, start: number, end: number): Atom[] {
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  const atoms: Atom[] = [];
  let pos = start;
  while (pos + 8 <= end) {
    let size = dv.getUint32(pos);
    let header = 8;
    const type = String.fromCharCode(buf[pos + 4], buf[pos + 5], buf[pos + 6], buf[pos + 7]);
    if (size === 1) {
      if (pos + 16 > end) break;
      size = Number(dv.getBigUint64(pos + 8));
      header = 16;
    } else if (size === 0) {
      size = end - pos;
    }
    if (size < header || pos + size > end) break;
    atoms.push({ type, start: pos, size, header });
    pos += size;
  }
  return atoms;
}

const child = (buf: Uint8Array, parent: Atom, type: string) =>
  readAtoms(buf, parent.start + parent.header, parent.start + parent.size).find((a) => a.type === type);

function buildStillImageTrack(opts: {
  trackId: number;
  videoTrackId: number;
  movieTimescale: number;
  creationTime: number;
  stillTimeSec: number;
  sampleOffset: number;
}): Uint8Array {
  const { trackId, videoTrackId, movieTimescale, creationTime, stillTimeSec, sampleOffset } = opts;
  const MEDIA_TIMESCALE = 600;
  const SAMPLE_SIZE = 9;

  const emptyEdit = Math.max(0, Math.round(stillTimeSec * movieTimescale));
  const sampleEdit = Math.max(1, Math.round(movieTimescale / MEDIA_TIMESCALE));
  const trackDuration = emptyEdit + sampleEdit;

  const identityMatrix = concat(
    u32(0x00010000), u32(0), u32(0),
    u32(0), u32(0x00010000), u32(0),
    u32(0), u32(0), u32(0x40000000)
  );

  const tkhd = fullBox(
    'tkhd', 0, 0x0f,
    u32(creationTime), u32(creationTime), u32(trackId), u32(0), u32(trackDuration),
    new Uint8Array(8), u16(0), u16(0), u16(0), u16(0), identityMatrix, u32(0), u32(0)
  );

  const elst = fullBox(
    'elst', 0, 0,
    u32(2),
    u32(emptyEdit), u32(0xffffffff), u32(0x00010000),
    u32(sampleEdit), u32(0), u32(0x00010000)
  );
  const edts = box('edts', elst);
  const tref = box('tref', box('cdsc', u32(videoTrackId)));

  const mdhd = fullBox(
    'mdhd', 0, 0,
    u32(creationTime), u32(creationTime), u32(MEDIA_TIMESCALE), u32(1), u16(0x55c4), u16(0)
  );
  const mdiaHdlr = fullBox(
    'hdlr', 0, 0,
    str('mhlr'), str('meta'), str('appl'), u32(1), u32(0), pascal('Core Media Metadata')
  );

  const gmhd = box('gmhd', fullBox('gmin', 0, 0, u16(0x0040), u16(0x8000), u16(0x8000), u16(0x8000), u16(0), u16(0)));
  const dataHdlr = fullBox(
    'hdlr', 0, 0,
    str('dhlr'), str('alis'), str('appl'), u32(0), u32(0), pascal('Core Media Data Handler')
  );
  const dinf = box('dinf', fullBox('dref', 0, 0, u32(1), fullBox('alis', 0, 1)));

  const keyEntry = box(
    u32(1),
    box('keyd', str('mdta'), str('com.apple.quicktime.still-image-time')),
    box('dtyp', u32(0), u32(65)) // 65 = signed int8
  );
  const mebx = box('mebx', new Uint8Array(6), u16(1), box('keys', keyEntry));
  const stsd = fullBox('stsd', 0, 0, u32(1), mebx);
  const stts = fullBox('stts', 0, 0, u32(1), u32(1), u32(1));
  const stsc = fullBox('stsc', 0, 0, u32(1), u32(1), u32(1), u32(1));
  const stsz = fullBox('stsz', 0, 0, u32(0), u32(1), u32(SAMPLE_SIZE));
  const stco = fullBox('stco', 0, 0, u32(1), u32(sampleOffset));
  const stbl = box('stbl', stsd, stts, stsc, stsz, stco);

  const minf = box('minf', gmhd, dataHdlr, dinf, stbl);
  const mdia = box('mdia', mdhd, mdiaHdlr, minf);
  return box('trak', tkhd, edts, tref, mdia);
}

/** Isi sample: panjang(4) + id lokal(4) + nilai int8 -1. Waktu foto diambil dari posisi sample. */
const STILL_IMAGE_SAMPLE = concat(u32(9), u32(1), u8(0xff));

export function addStillImageTimeTrack(mov: Uint8Array, stillTimeSec: number): Uint8Array | null {
  try {
    const dv = new DataView(mov.buffer, mov.byteOffset, mov.byteLength);
    const top = readAtoms(mov, 0, mov.length);
    const moov = top[top.length - 1];
    if (!moov || moov.type !== 'moov') return null;
    if (top.some((a) => a.type === 'moov' && a !== moov)) return null;

    const moovStart = moov.start + moov.header;
    const moovEnd = moov.start + moov.size;
    const moovChildren = readAtoms(mov, moovStart, moovEnd);
    const mvhd = moovChildren.find((a) => a.type === 'mvhd');
    if (!mvhd) return null;

    // mvhd: versi 0 (32-bit) atau 1 (64-bit)
    const p = mvhd.start + mvhd.header;
    const version = mov[p];
    let movieTimescale: number;
    let durationUnits: number;
    let creationTime = 0;
    let nextTrackIdPos: number;
    if (version === 0) {
      creationTime = dv.getUint32(p + 4);
      movieTimescale = dv.getUint32(p + 12);
      durationUnits = dv.getUint32(p + 16);
      nextTrackIdPos = p + 4 + 4 + 4 + 4 + 4 + 4 + 2 + 10 + 36 + 24;
    } else if (version === 1) {
      movieTimescale = dv.getUint32(p + 20);
      durationUnits = Number(dv.getBigUint64(p + 24));
      nextTrackIdPos = p + 4 + 8 + 8 + 4 + 8 + 4 + 2 + 10 + 36 + 24;
    } else {
      return null;
    }
    if (!movieTimescale) return null;

    const movieDurationSec = durationUnits / movieTimescale;
    const stillTime = Math.min(Math.max(0, stillTimeSec), Math.max(0, movieDurationSec - 0.05));
    const nextTrackId = dv.getUint32(nextTrackIdPos);

    // Cari track video untuk referensi 'cdsc'
    let videoTrackId = 1;
    for (const trak of moovChildren.filter((a) => a.type === 'trak')) {
      const mdia = child(mov, trak, 'mdia');
      const hdlr = mdia && child(mov, mdia, 'hdlr');
      const tkhd = child(mov, trak, 'tkhd');
      if (!hdlr || !tkhd) continue;
      const handler = String.fromCharCode(...mov.slice(hdlr.start + hdlr.header + 8, hdlr.start + hdlr.header + 12));
      if (handler === 'vide') {
        const tp = tkhd.start + tkhd.header;
        videoTrackId = dv.getUint32(tp + (mov[tp] === 1 ? 20 : 12));
        break;
      }
    }

    // Susun ulang: [sebelum moov][moov baru + trak][mdat baru berisi sample]
    const moovPayloadOld = mov.slice(moovStart, moovEnd);
    const newMoovSize = moov.header + moovPayloadOld.length + 0; // diisi setelah trak dibuat
    const dummyTrak = buildStillImageTrack({
      trackId: nextTrackId, videoTrackId, movieTimescale, creationTime, stillTimeSec: stillTime, sampleOffset: 0,
    });
    const finalMoovSize = newMoovSize + dummyTrak.length;
    const sampleOffset = moov.start + finalMoovSize + 8; // mdat baru: 8 byte header

    const trak = buildStillImageTrack({
      trackId: nextTrackId, videoTrackId, movieTimescale, creationTime, stillTimeSec: stillTime, sampleOffset,
    });

    const patchedPayload = moovPayloadOld.slice();
    new DataView(patchedPayload.buffer).setUint32(nextTrackIdPos - moovStart, nextTrackId + 1);

    const before = mov.slice(0, moov.start);
    const newMoov = box('moov', patchedPayload, trak);
    if (newMoov.length !== finalMoovSize) return null;
    return concat(before, newMoov, box('mdat', STILL_IMAGE_SAMPLE));
  } catch {
    return null;
  }
}
