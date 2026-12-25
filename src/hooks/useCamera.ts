import { useCallback, useEffect, useRef, useState } from 'react';

export interface CameraCapabilitiesInfo {
  hasZoom: boolean;
  minZoom: number;
  maxZoom: number;
  stepZoom: number;
  devices: MediaDeviceInfo[];
}

export function useCamera() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [isReady, setIsReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>('');
  const [resolution, setResolution] = useState<{ width: number; height: number }>({
    width: 1920,
    height: 1440,
  });
  const [zoom, setZoomState] = useState<number>(1);
  const [capabilities, setCapabilities] = useState<CameraCapabilitiesInfo>({
    hasZoom: false,
    minZoom: 1,
    maxZoom: 1,
    stepZoom: 0.1,
    devices: [],
  });

  const requestRef = useRef(0);

  const stopCamera = useCallback(() => {
    requestRef.current += 1; // batalkan permintaan kamera yang masih berjalan
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setIsReady(false);
  }, []);

  const startCamera = useCallback(async () => {
    stopCamera();
    setError(null);
    const request = requestRef.current;

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setError('Browser tidak mendukung akses kamera atau halaman tidak diakses melalui HTTPS.');
      return;
    }

    try {
      const videoConstraints: MediaTrackConstraints = selectedDeviceId
        ? {
            deviceId: { exact: selectedDeviceId },
            width: { ideal: resolution.width },
            height: { ideal: resolution.height },
          }
        : {
            facingMode: { ideal: facingMode },
            width: { ideal: resolution.width },
            height: { ideal: resolution.height },
          };

      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: videoConstraints,
          audio: true,
        });
      } catch {
        stream = await navigator.mediaDevices.getUserMedia({
          video: videoConstraints,
          audio: false,
        });
      }

      // Halaman sudah ditutup / kamera sudah diganti saat menunggu izin: matikan stream ini.
      if (request !== requestRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }

      streamRef.current = stream;

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }

      const devices = (await navigator.mediaDevices.enumerateDevices()).filter(
        (d) => d.kind === 'videoinput'
      );

      const videoTrack = stream.getVideoTracks()[0];
      const trackCaps = (videoTrack?.getCapabilities?.() ?? {}) as MediaTrackCapabilities & {
        zoom?: { min: number; max: number; step: number };
      };

      setCapabilities({
        hasZoom: Boolean(trackCaps.zoom),
        minZoom: trackCaps.zoom?.min ?? 1,
        maxZoom: trackCaps.zoom?.max ?? 1,
        stepZoom: trackCaps.zoom?.step ?? 0.1,
        devices,
      });

      setIsReady(true);
    } catch (err) {
      if (request !== requestRef.current) return;
      const domErr = err as DOMException;
      if (domErr.name === 'NotAllowedError') {
        setError('Izin kamera ditolak. Aktifkan izin kamera pada pengaturan browser Anda.');
      } else if (domErr.name === 'NotFoundError') {
        setError('Kamera tidak ditemukan pada perangkat ini.');
      } else {
        setError(`Gagal mengakses kamera: ${domErr.message}`);
      }
    }
  }, [facingMode, resolution.height, resolution.width, selectedDeviceId, stopCamera]);

  const setZoom = useCallback(
    async (nextZoom: number) => {
      setZoomState(nextZoom);
      const track = streamRef.current?.getVideoTracks()[0];
      if (track && capabilities.hasZoom) {
        try {
          await track.applyConstraints({
            advanced: [{ zoom: nextZoom } as MediaTrackConstraintSet],
          });
        } catch {
          // Ignore unsupported runtime constraint changes
        }
      }
    },
    [capabilities.hasZoom]
  );

  const toggleFacingMode = useCallback(() => {
    setSelectedDeviceId('');
    setFacingMode((prev) => (prev === 'user' ? 'environment' : 'user'));
  }, []);

  useEffect(() => {
    startCamera();
    return () => stopCamera();
  }, [startCamera, stopCamera]);

  return {
    videoRef,
    streamRef,
    isReady,
    error,
    facingMode,
    toggleFacingMode,
    selectedDeviceId,
    setSelectedDeviceId,
    resolution,
    setResolution,
    zoom,
    setZoom,
    capabilities,
    restartCamera: startCamera,
    stopCamera,
  };
}
