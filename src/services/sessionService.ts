import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { CapturedSnap } from '../types/booth';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface SignedUploadTarget {
  bucket: string;
  path: string;
  token: string;
}

export interface PersistedSessionResult {
  sessionId: string;
  sessionCode: string;
  accessToken: string;
  galleryUrl: string;
  expiresAt: string;
}

export async function persistSessionAndUpload(params: {
  snaps: CapturedSnap[];
  frameId: string;
  filterSlug: string;
  livePhotoEnabled: boolean;
  framedBlob: Blob;
  gifBlob?: Blob;
  liveZipBlob?: Blob;
}): Promise<PersistedSessionResult> {
  const baseUrl = (import.meta.env.VITE_PUBLIC_APP_URL || window.location.origin).replace(/\/+$/, '');

  if (!isSupabaseConfigured) {
    const localId = crypto.randomUUID();
    const localToken =
      crypto.randomUUID().replace(/-/g, '') + crypto.randomUUID().replace(/-/g, '');
    return {
      sessionId: localId,
      sessionCode: `VRD-${localId.slice(0, 6).toUpperCase()}`,
      accessToken: localToken,
      galleryUrl: `${baseUrl}/gallery/${localToken}`,
      expiresAt: new Date(Date.now() + 7 * 86400 * 1000).toISOString(),
    };
  }

  const exportsManifest = [
    {
      key: 'framed',
      bucket: 'session-strips',
      fileName: 'framed_strip.png',
      exportType: 'PHOTO_STRIP',
      mimeType: 'image/png',
    },
    {
      key: 'gif',
      bucket: 'session-gifs',
      fileName: 'animated.gif',
      exportType: 'GIF',
      mimeType: 'image/gif',
    },
    {
      key: 'liveZip',
      bucket: 'session-live-photos',
      fileName: 'apple_live_photo.zip',
      exportType: 'LIVE_PHOTO_BUNDLE',
      mimeType: 'application/zip',
    },
  ];

  const validFrameUuid = UUID_REGEX.test(params.frameId) ? params.frameId : null;

  const { data, error } = await supabase.functions.invoke('create-session', {
    body: {
      frameId: validFrameUuid,
      filterSlug: params.filterSlug,
      livePhotoEnabled: params.livePhotoEnabled,
      exportsManifest: [
        ...exportsManifest.filter(
          (item) => (item.key !== 'gif' || params.gifBlob) && (item.key !== 'liveZip' || params.liveZipBlob)
        ),
        ...params.snaps.map((_, i) => ({ key: `still${i + 1}` })),
      ],
    },
  });

  if (error || !data?.session) {
    throw new Error(error?.message || 'Gagal membuat sesi Supabase.');
  }

  const { session, signedUploads } = data as {
    session: {
      id: string;
      session_code: string;
      access_token: string;
      expires_at: string;
    };
    signedUploads?: {
      framed?: SignedUploadTarget;
      gif?: SignedUploadTarget;
      liveZip?: SignedUploadTarget;
    };
  };

  if (!session.access_token) {
    throw new Error('Token akses galeri sesi tidak ditemukan dari server.');
  }

  const uploadWithToken = async (
    target: SignedUploadTarget | undefined,
    fileBlob: Blob | undefined,
    contentType: string
  ) => {
    if (!fileBlob || !target?.bucket || !target?.path || !target?.token) return;
    const { error: uploadError } = await supabase.storage
      .from(target.bucket)
      .uploadToSignedUrl(target.path, target.token, fileBlob, { contentType });

    if (uploadError) {
      throw new Error(`Gagal mengunggah file (${target.bucket}): ${uploadError.message}`);
    }
  };

  await Promise.all([
    uploadWithToken(signedUploads?.framed, params.framedBlob, 'image/png'),
    uploadWithToken(signedUploads?.gif, params.gifBlob, 'image/gif'),
    uploadWithToken(signedUploads?.liveZip, params.liveZipBlob, 'application/zip'),
  ]);

  // Foto satuan bersifat tambahan: kalau gagal, galeri & QR tetap jadi.
  await Promise.allSettled(
    params.snaps.map(async (snap, i) => {
      const target = (signedUploads as Record<string, SignedUploadTarget | undefined> | undefined)?.[`still${i + 1}`];
      if (!target) return;
      const blob = await (await fetch(snap.stillDataUrl)).blob();
      await uploadWithToken(target, blob, blob.type);
    })
  );

  return {
    sessionId: session.id,
    sessionCode: session.session_code,
    accessToken: session.access_token,
    galleryUrl: `${baseUrl}/gallery/${session.access_token}`,
    expiresAt: session.expires_at,
  };
}
