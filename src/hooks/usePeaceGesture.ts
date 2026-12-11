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
        const vision = await FilesetResolver.forVisionTasks(
          'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm'
        );
        const landmarker = await HandLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath:
              'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',
            delegate: 'GPU',
          },
          runningMode: 'VIDEO',
          numHands: 1,
        });
        if (!cancelled) {
          landmarkerRef.current = landmarker;
          setModelReady(true);
        }
      } catch {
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
    const isPeacePose = (lm: NormalizedLandmark[]): boolean => {
      const indexExtended = lm[8].y < lm[6].y - 0.025;
      const middleExtended = lm[12].y < lm[10].y - 0.025;
      const ringFolded = lm[16].y > lm[14].y;
      const pinkyFolded = lm[20].y > lm[18].y;
      const fingerSpread = Math.abs(lm[8].x - lm[12].x) > 0.03;
      return indexExtended && middleExtended && ringFolded && pinkyFolded && fingerSpread;
    };

    const detectLoop = () => {
      const video = videoRef.current;
      const landmarker = landmarkerRef.current;

      if (video && landmarker && video.readyState >= 2) {
        const result = landmarker.detectForVideo(video, performance.now());
        const hand = result.landmarks?.[0];
        const detected = hand ? isPeacePose(hand) : false;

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
