declare module 'piexifjs' {
  export interface ExifDict {
    '0th'?: Record<number, unknown>;
    Exif?: Record<number, unknown>;
    GPS?: Record<number, unknown>;
    Interop?: Record<number, unknown>;
    '1st'?: Record<number, unknown>;
    thumbnail?: string | null;
  }

  export const TagValues: {
    ImageIFD: Record<string, number>;
    ExifIFD: Record<string, number>;
    GPSIFD: Record<string, number>;
    InteropIFD: Record<string, number>;
  };

  export const ImageIFD: Record<string, number>;
  export const ExifIFD: Record<string, number>;
  export const GPSIFD: Record<string, number>;
  export const InteropIFD: Record<string, number>;

  export function dump(exifObj: ExifDict): string;
  export function load(dataUrl: string): ExifDict;
  export function insert(exifBytes: string, dataUrl: string): string;
  export function remove(dataUrl: string): string;

  const piexif: {
    TagValues: typeof TagValues;
    ImageIFD: typeof ImageIFD;
    ExifIFD: typeof ExifIFD;
    GPSIFD: typeof GPSIFD;
    InteropIFD: typeof InteropIFD;
    dump: typeof dump;
    load: typeof load;
    insert: typeof insert;
    remove: typeof remove;
  };

  export default piexif;
}
