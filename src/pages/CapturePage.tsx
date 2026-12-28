import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { RefreshCw } from 'lucide-react';
import { PeaceSignIcon } from '../components/common/PeaceSignIcon';
import { Header, LiveTimeBadge } from '../components/common/VaradayseLogo';
import { photoSlotNumbers } from '../config/photoLayouts';
import { useBooth } from '../contexts/BoothContext';
import { useCamera } from '../hooks/useCamera';
import { useLivePhotoBuffer } from '../hooks/useLivePhotoBuffer';
import { usePeaceGesture } from '../hooks/usePeaceGesture';

const CaptureSession: React.FC = () => {
  const navigate = useNavigate();
  const { snaps, setSnapAtSlot, retakeTargetSlot, setRetakeTargetSlot, settings, photoCount } =
    useBooth();
  const totalPhotos = photoCount ?? 4;
  const slotNumbers = photoSlotNumbers(totalPhotos);

  const {
    videoRef,
    streamRef,
    isReady,
    error,
    facingMode,
    toggleFacingMode,
    zoom,
    setZoom,
    capabilities,
    stopCamera,
  } = useCamera();

  const { beginLiveClip, finishLiveClip, cancelLiveClip } = useLivePhotoBuffer(
    streamRef.current,
    settings.enable_live_photo
  );

  const [countdown, setCountdown] = useState<number | null>(null);
  const [isAutoMode, setIsAutoMode] = useState(false);
  const [isCapturing, setIsCapturing] = useState(false);
  const [flashActive, setFlashActive] = useState(false);
  const timerRef = useRef<number | null>(null);
  const liveStartTimerRef = useRef<number | null>(null);

  const nextSlotIndex =
    retakeTargetSlot ??
    (slotNumbers.find((idx) => !snaps.some((s) => s.slotIndex === idx)) || null);

  const executeShutterForSlot = useCallback(
    async (targetSlot: number) => {
      const video = videoRef.current;
      if (!video) return;

      setIsCapturing(true);
      setFlashActive(true);
      setTimeout(() => setFlashActive(false), 180);

      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth || 1280;
      canvas.height = video.videoHeight || 960;
      const ctx = canvas.getContext('2d')!;

      if (facingMode === 'user') {
        ctx.translate(canvas.width, 0);
        ctx.scale(-1, 1);
      }
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

      // Catat waktu shutter sekarang; klip live masih merekam ±1,5 detik lagi.
      const liveClipPromise = finishLiveClip();

      const stillDataUrl = canvas.toDataURL('image/jpeg', 0.96);
      const stillBlob = await new Promise<Blob>((res) =>
        canvas.toBlob((b) => res(b!), 'image/jpeg', 0.96)
      );

      const liveClip = await liveClipPromise;

      setSnapAtSlot({
        slotIndex: targetSlot,
        stillDataUrl,
        stillBlob,
        liveVideoBlob: liveClip?.blob ?? null,
        liveStillTimeSec: liveClip?.stillTimeSec,
        liveMirrored: facingMode === 'user',
        liveContentUuid: crypto.randomUUID().toUpperCase(),
        capturedAt: Date.now(),
        width: canvas.width,
        height: canvas.height,
      });

      setIsCapturing(false);

      if (retakeTargetSlot !== null) {
        setRetakeTargetSlot(null);
        stopCamera();
        navigate('/review');
      }
    },
    [
      facingMode,
      finishLiveClip,
      navigate,
      retakeTargetSlot,
      setRetakeTargetSlot,
      setSnapAtSlot,
      stopCamera,
      videoRef,
    ]
  );

  const triggerCountdownAndSnap = useCallback(
    (slotToCapture: number) => {
      if (countdown !== null || isCapturing) return;
      let current = settings.countdown_seconds || 3;
      setCountdown(current);

      // Mulai merekam ±1,5 detik sebelum shutter (atau langsung jika hitung mundur lebih pendek).
      if (liveStartTimerRef.current) clearTimeout(liveStartTimerRef.current);
      liveStartTimerRef.current = window.setTimeout(
        beginLiveClip,
        Math.max(0, current * 1000 - 1500)
      );

      timerRef.current = window.setInterval(() => {
        current -= 1;
        if (current > 0) {
          setCountdown(current);
        } else {
          if (timerRef.current) clearInterval(timerRef.current);
          setCountdown(null);
          executeShutterForSlot(slotToCapture);
        }
      }, 1000);
    },
    [beginLiveClip, countdown, executeShutterForSlot, isCapturing, settings.countdown_seconds]
  );

  useEffect(() => {
    if (retakeTargetSlot === null && snaps.length >= totalPhotos && !isCapturing) {
      const doneTimeout = setTimeout(() => {
        setIsAutoMode(false);
        stopCamera();
        navigate('/review');
      }, 650);
      return () => clearTimeout(doneTimeout);
    }
  }, [isCapturing, navigate, retakeTargetSlot, snaps.length, stopCamera, totalPhotos]);

  useEffect(() => {
    if (!isAutoMode || isCapturing || countdown !== null || !nextSlotIndex) return;
    const gap = setTimeout(() => {
      triggerCountdownAndSnap(nextSlotIndex);
    }, (settings.auto_snap_interval_seconds || 2) * 1000);
    return () => clearTimeout(gap);
  }, [
    countdown,
    isAutoMode,
    isCapturing,
    nextSlotIndex,
    settings.auto_snap_interval_seconds,
    triggerCountdownAndSnap,
  ]);

  const { isPeaceDetected, holdProgress } = usePeaceGesture({
    videoRef,
    enabled: settings.enable_gesture_capture && isReady && !isAutoMode,
    isBusy: countdown !== null || isCapturing || nextSlotIndex === null,
    onTriggerCapture: () => {
      if (nextSlotIndex) triggerCountdownAndSnap(nextSlotIndex);
    },
  });

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (liveStartTimerRef.current) clearTimeout(liveStartTimerRef.current);
      cancelLiveClip();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="min-h-app flex flex-col relative overflow-hidden">
      <Header />

      {/* Latar 7 Garis Vertikal */}
      <div aria-hidden="true" className="fixed inset-0 flex z-0 pointer-events-none">
        <div className="flex-1 bg-[#8B1232]" />
        <div className="w-[7%] bg-[#E9ECE9]" />
        <div className="flex-1 bg-[#4D674F]" />
        <div className="w-[7%] bg-[#E9ECE9]" />
        <div className="flex-1 bg-[#194765]" />
        <div className="w-[7%] bg-[#E9ECE9]" />
        <div className="flex-1 bg-[#382F29]" />
      </div>

      <main className="flex-1 relative z-10 max-w-6xl w-full mx-auto px-4 md:px-10 py-5 flex flex-col justify-between gap-4">
        <div className="flex-1 flex flex-col md:flex-row items-stretch gap-4 md:gap-6 min-h-[420px]">
          {/* 4 Indikator Foto di Sisi Kiri */}
          <div className="flex md:flex-col justify-between gap-3 md:w-[140px] shrink-0">
            {slotNumbers.map((num) => {
              const captured = snaps.find((s) => s.slotIndex === num);
              const isCurrent = nextSlotIndex === num;
              return (
                <div
                  key={num}
                  className={`flex-1 min-w-0 min-h-[78px] ${
                    slotNumbers.length > 4 ? 'md:min-h-[72px]' : 'md:min-h-[112px]'
                  } bg-[#D9D9D9] rounded-xl border-2 transition-all overflow-hidden relative flex items-center justify-center shadow-[3px_3px_0_rgba(16,16,20,0.28)] ${
                    isCurrent
                      ? 'border-[#8B1232] ring-2 ring-[#8B1232]/40 animate-vara-pulse'
                      : 'border-[#3D3D3F]'
                  }`}
                >
                  {captured ? (
                    <img
                      key={captured.liveContentUuid}
                      src={captured.stillDataUrl}
                      alt={`Snap ${num}`}
                      className="animate-vara-pop w-full h-full object-cover"
                    />
                  ) : (
                    <span
                      key={`${num}-${isCurrent}`}
                      className={`text-2xl md:text-3xl font-semibold text-[#101014] ${
                        isCurrent ? 'animate-vara-pop' : ''
                      }`}
                    >
                      {num}
                    </span>
                  )}
                </div>
              );
            })}
          </div>

          {/* Preview Kamera Besar di Tengah */}
          <div className="flex-1 bg-[#D9D9D9] rounded-2xl border-[3px] border-dashed border-[#3D3D3F] shadow-[4px_4px_0_rgba(16,16,20,0.28)] relative overflow-hidden flex items-center justify-center">
            {error ? (
              <div className="p-6 text-center max-w-md">
                <p className="font-bold text-[#8B1232] mb-2">Akses Kamera Diperlukan</p>
                <p className="text-sm text-[#101014]">{error}</p>
              </div>
            ) : (
              <>
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  className={`w-full h-full object-cover ${
                    facingMode === 'user' ? 'scale-x-[-1]' : ''
                  }`}
                />

                <div className="absolute top-3 right-3 flex items-center gap-2 z-20">
                  {capabilities.hasZoom && (
                    <div className="bg-[#3D3D3F]/85 text-[#E9ECE9] px-2.5 py-1 rounded-lg text-xs flex items-center gap-1.5">
                      <span>Zoom</span>
                      <input
                        type="range"
                        min={capabilities.minZoom}
                        max={Math.min(capabilities.maxZoom, 4)}
                        step={capabilities.stepZoom}
                        value={zoom}
                        onChange={(e) => setZoom(parseFloat(e.target.value))}
                        className="w-16 accent-[#E9ECE9]"
                      />
                    </div>
                  )}
                  <button
                    onClick={toggleFacingMode}
                    title="Ganti Kamera Depan / Belakang"
                    className="btn-pop bg-[#3D3D3F]/85 hover:bg-[#3D3D3F] text-[#E9ECE9] p-2 rounded-lg"
                  >
                    <RefreshCw className="w-4 h-4" />
                  </button>
                </div>

                {isPeaceDetected && (
                  <div className="animate-vara-pop absolute top-3 left-3 z-20 w-52 bg-[#D9D9D9] border-2 border-[#3D3D3F] rounded-xl shadow-[3px_3px_0_rgba(16,16,20,0.28)] overflow-hidden text-[#101014]">
                    <div className="flex items-center gap-2 bg-[#8B1232] text-[#E9ECE9] px-3 py-1.5 text-xs font-semibold">
                      <PeaceSignIcon className="w-4 h-4 shrink-0" />
                      <span>Peace Sign Terdeteksi</span>
                    </div>
                    <div className="flex items-center gap-2 px-3 py-2">
                      <div className="flex-1 h-2 rounded-full bg-[#E9ECE9] overflow-hidden">
                        <div className="h-full bg-[#4D674F]" style={{ width: `${holdProgress}%` }} />
                      </div>
                      <span className="w-9 text-right text-xs font-bold tabular-nums">{holdProgress}%</span>
                    </div>
                  </div>
                )}

                {countdown !== null && (
                  <div className="absolute inset-0 bg-[#101014]/35 flex items-center justify-center z-30">
                    <span
                      key={countdown}
                      className="animate-vara-pop text-8xl md:text-9xl font-black text-[#E9ECE9] drop-shadow-[0_4px_12px_rgba(0,0,0,0.6)]"
                    >
                      {countdown}
                    </span>
                  </div>
                )}

                {flashActive && <div className="absolute inset-0 bg-white z-40" />}
              </>
            )}
          </div>
        </div>

        {/* Panel Kontrol Bawah */}
        <div className="w-full bg-[#D9D9D9] px-4 md:px-6 py-3.5 flex flex-col md:flex-row items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
            <button
              disabled={!isReady || countdown !== null || isCapturing || !nextSlotIndex}
              onClick={() => {
                setIsAutoMode(false);
                if (nextSlotIndex) triggerCountdownAndSnap(nextSlotIndex);
              }}
              className="btn-pop flex-1 md:flex-none bg-[#3D3D3F] hover:bg-[#2c2c2e] disabled:opacity-50 text-[#E9ECE9] px-6 py-3 text-base md:text-lg"
            >
              <strong className="font-bold">Manual</strong> Snap ({settings.countdown_seconds}s)
            </button>

            <button
              disabled={!isReady || countdown !== null || isCapturing || !nextSlotIndex}
              onClick={() => {
                setIsAutoMode(true);
                if (nextSlotIndex) triggerCountdownAndSnap(nextSlotIndex);
              }}
              className="btn-pop flex-1 md:flex-none bg-[#3D3D3F] hover:bg-[#2c2c2e] disabled:opacity-50 text-[#E9ECE9] px-6 py-3 text-base md:text-lg"
            >
              <strong className="font-bold">Automatic</strong> Snap ({settings.countdown_seconds}s)
            </button>
          </div>

          <div className="flex items-center gap-2 text-xs md:text-sm text-[#101014]">
            <PeaceSignIcon className="w-4 h-4 shrink-0" />
            <span>
              Strike a <strong className="font-bold">Peace Sign</strong> or Hit the Shutter!
            </span>
          </div>
        </div>
      </main>

      <LiveTimeBadge />
    </div>
  );
};

export const CapturePage: React.FC = () => {
  const { photoCount } = useBooth();
  // Belum memilih jumlah foto (mis. membuka /capture langsung): wajib lewat halaman pilihan dulu.
  if (photoCount === null) return <Navigate to="/choose" replace />;
  return <CaptureSession />;
};
