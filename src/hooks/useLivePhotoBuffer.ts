import { useCallback, useEffect, useRef } from 'react';

export function useLivePhotoBuffer(stream: MediaStream | null, enabled: boolean) {
  const chunksRef = useRef<Array<{ blob: Blob; timestamp: number }>>([]);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const mimeTypeRef = useRef<string>('video/webm');

  useEffect(() => {
    if (!stream || !enabled || typeof MediaRecorder === 'undefined') return;

    const preferredTypes = [
      'video/mp4;codecs=avc1,mp4a.40.2',
      'video/mp4',
      'video/webm;codecs=vp9,opus',
      'video/webm',
    ];
    const supported = preferredTypes.find((t) => MediaRecorder.isTypeSupported(t)) ?? '';
    mimeTypeRef.current = supported || 'video/webm';

    const recorder = supported
      ? new MediaRecorder(stream, { mimeType: supported, videoBitsPerSecond: 3_500_000 })
      : new MediaRecorder(stream);

    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) {
        const now = Date.now();
        chunksRef.current.push({ blob: ev.data, timestamp: now });
        chunksRef.current = chunksRef.current.filter((c) => now - c.timestamp <= 3500);
      }
    };

    recorder.start(250);
    recorderRef.current = recorder;

    return () => {
      if (recorder.state !== 'inactive') recorder.stop();
      chunksRef.current = [];
    };
  }, [stream, enabled]);

  const harvestLiveClip = useCallback(async (): Promise<Blob | null> => {
    if (!enabled || !recorderRef.current) return null;
    await new Promise((resolve) => setTimeout(resolve, 1500));
    const recentBlobs = chunksRef.current.map((c) => c.blob);
    if (recentBlobs.length === 0) return null;
    return new Blob(recentBlobs, { type: mimeTypeRef.current });
  }, [enabled]);

  return { harvestLiveClip };
}
