import { useEffect, useRef, useState } from 'react';
import { FilesetResolver, HandLandmarker, NormalizedLandmark } from '@mediapipe/tasks-vision';

interface UsePeaceGestureOptions {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  enabled: boolean;
  isBusy: boolean;
  onTriggerCapture: () => void;
}

// Durasi tahan gestur Peace Sign dipangkas 50% (375ms) agar responsif dan cepat
const PEACE_HOLD_DURATION_MS = 375;

export function usePeaceGesture({
  videoRef,
  enabled,
  isBusy,
  onTriggerCapture,
}: UsePeaceGestureOptions) {
  const [isPeaceDetected, setIsPeaceDetected] = useState(false);
  const [holdProgress, setHoldProgress] = useState(0);
  const [modelReady, setModelReady] = useState(false);

  const landmarkerRef = useRef<HandLandmarker | null>(null);
  const holdStartRef = useRef<number | null>(null);
  const mustReleaseRef = useRef<boolean>(false);

  useEffect(() => {
    let cancelled = false;
    async function init() {
      try {
        // Versi WASM harus sama dengan versi paket @mediapipe/tasks-vision.
        const vision = await FilesetResolver.forVisionTasks(
          'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.35/wasm'
        );
        const create = (delegate: 'GPU' | 'CPU') =>
          HandLandmarker.createFromOptions(vision, {
            baseOptions: {
              modelAssetPath:
                'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',
              delegate,
            },
            runningMode: 'VIDEO',
            numHands: 2,
          });
        // Sebagian HP/laptop tidak mendukung GPU: pakai CPU sebagai cadangan.
        const landmarker = await create('GPU').catch(() => create('CPU'));
        if (!cancelled) {
          landmarkerRef.current = landmarker;
          setModelReady(true);
        }
      } catch (err) {
        console.error('Peace Sign model gagal dimuat', err);
        setModelReady(false);
      }
    }
    init();
    return () => {
      cancelled = true;
      landmarkerRef.current?.close();
    };
  }, []);

  useEffect(() => {
    if (!enabled || !modelReady) return;

    let rafId: number;
    // Diukur dari jarak ke pergelangan, jadi tangan miring atau menyamping tetap terbaca.
    const isPeacePose = (lm: NormalizedLandmark[], w: number, h: number): boolean => {
      const dist = (a: number, b: number) => Math.hypot((lm[a].x - lm[b].x) * w, (lm[a].y - lm[b].y) * h);
      const reach = (tip: number, pip: number) => dist(tip, 0) / dist(pip, 0);
      const palm = dist(0, 9);
      return (
        reach(8, 6) > 1.15 &&
        reach(12, 10) > 1.15 &&
        reach(16, 14) < 1.1 &&
        reach(20, 18) < 1.1 &&
        dist(8, 12) > palm * 0.25
      );
    };

    let lastSeen = 0;
    const detectLoop = () => {
      const video = videoRef.current;
      const landmarker = landmarkerRef.current;

      if (video && landmarker && video.readyState >= 2) {
        const result = landmarker.detectForVideo(video, performance.now());
        const seen = !!result.landmarks?.some((hand) => isPeacePose(hand, video.videoWidth, video.videoHeight));
        if (seen) lastSeen = performance.now();
        // Toleransi 200ms supaya satu frame yang meleset tidak mengulang hitungan.
        const detected = performance.now() - lastSeen < 200 && lastSeen > 0;

        setIsPeaceDetected(detected);

        if (!detected) {
          mustReleaseRef.current = false;
          holdStartRef.current = null;
          setHoldProgress(0);
        } else if (!isBusy && !mustReleaseRef.current) {
          if (!holdStartRef.current) {
            holdStartRef.current = performance.now();
          }
          const elapsed = performance.now() - holdStartRef.current;
          const pct = Math.min(100, Math.round((elapsed / PEACE_HOLD_DURATION_MS) * 100));
          setHoldProgress(pct);

          if (elapsed >= PEACE_HOLD_DURATION_MS) {
            mustReleaseRef.current = true;
            holdStartRef.current = null;
            setHoldProgress(0);
            onTriggerCapture();
          }
        }
      }

      rafId = requestAnimationFrame(detectLoop);
    };

    rafId = requestAnimationFrame(detectLoop);
    return () => cancelAnimationFrame(rafId);
  }, [enabled, isBusy, modelReady, onTriggerCapture, videoRef]);

  return { isPeaceDetected, holdProgress, modelReady };
}
