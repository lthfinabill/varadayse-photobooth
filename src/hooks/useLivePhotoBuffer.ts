import { useCallback, useEffect, useRef } from 'react';

export interface LiveClipResult {
  blob: Blob;
  /** Detik di dalam klip tempat shutter ditekan (posisi foto diam). */
  stillTimeSec: number;
}

interface ClipSession {
  recorder: MediaRecorder;
  chunks: Blob[];
  startedAt: number;
}

const PREFERRED_TYPES = [
  'video/mp4;codecs=avc1,mp4a.40.2',
  'video/mp4',
  'video/webm;codecs=vp9,opus',
  'video/webm',
];

/**
 * Merekam satu klip pendek per jepretan: mulai ±1,5 detik sebelum shutter
 * (beginLiveClip), berhenti ±1,5 detik sesudahnya (finishLiveClip).
 * Setiap klip adalah file yang utuh dan bisa diputar, tidak lagi potongan chunk.
 */
export function useLivePhotoBuffer(stream: MediaStream | null, enabled: boolean) {
  const sessionRef = useRef<ClipSession | null>(null);

  const discardSession = useCallback(() => {
    const s = sessionRef.current;
    sessionRef.current = null;
    if (s && s.recorder.state !== 'inactive') {
      s.recorder.ondataavailable = null;
      s.recorder.stop();
    }
  }, []);

  useEffect(() => discardSession, [stream, discardSession]);

  const beginLiveClip = useCallback(() => {
    if (!enabled || !stream || typeof MediaRecorder === 'undefined') return;
    discardSession();

    const mimeType = PREFERRED_TYPES.find((t) => MediaRecorder.isTypeSupported(t));
    let recorder: MediaRecorder;
    try {
      recorder = mimeType
        ? new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 3_500_000 })
        : new MediaRecorder(stream);
    } catch (err) {
      console.warn('[livePhoto] MediaRecorder tidak bisa dibuat', err);
      return;
    }

    const chunks: Blob[] = [];
    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) chunks.push(ev.data);
    };
    recorder.start(200);
    sessionRef.current = { recorder, chunks, startedAt: performance.now() };
  }, [discardSession, enabled, stream]);

  /** Panggil tepat saat shutter ditekan; waktu shutter dicatat sebelum menunggu. */
  const finishLiveClip = useCallback(async (afterMs = 1500): Promise<LiveClipResult | null> => {
    const session = sessionRef.current;
    if (!session) return null;

    const stillTimeSec = (performance.now() - session.startedAt) / 1000;
    await new Promise((resolve) => setTimeout(resolve, afterMs));
    if (sessionRef.current !== session) return null;
    sessionRef.current = null;

    const blob = await new Promise<Blob | null>((resolve) => {
      const done = () =>
        resolve(
          session.chunks.length > 0
            ? new Blob(session.chunks, { type: session.recorder.mimeType || 'video/webm' })
            : null
        );
      if (session.recorder.state === 'inactive') {
        done();
        return;
      }
      session.recorder.onstop = done;
      session.recorder.stop();
    });

    return blob ? { blob, stillTimeSec } : null;
  }, []);

  return { beginLiveClip, finishLiveClip, cancelLiveClip: discardSession };
}
