import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { RefreshCw } from 'lucide-react';
import { Header, LiveTimeBadge } from '../components/common/VaradayseLogo';
import { useBooth } from '../contexts/BoothContext';
import { useCamera } from '../hooks/useCamera';
import { useLivePhotoBuffer } from '../hooks/useLivePhotoBuffer';
import { usePeaceGesture } from '../hooks/usePeaceGesture';

export const CapturePage: React.FC = () => {
  const navigate = useNavigate();
  const { snaps, setSnapAtSlot, retakeTargetSlot, setRetakeTargetSlot, settings } = useBooth();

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

  const { harvestLiveClip } = useLivePhotoBuffer(streamRef.current, settings.enable_live_photo);

  const [countdown, setCountdown] = useState<number | null>(null);
  const [isAutoMode, setIsAutoMode] = useState(false);
  const [isCapturing, setIsCapturing] = useState(false);
  const [flashActive, setFlashActive] = useState(false);
  const timerRef = useRef<number | null>(null);

  const nextSlotIndex =
    retakeTargetSlot ??
    ([1, 2, 3, 4].find((idx) => !snaps.some((s) => s.slotIndex === idx)) || null);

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

      const stillDataUrl = canvas.toDataURL('image/jpeg', 0.96);
      const stillBlob = await new Promise<Blob>((res) =>
        canvas.toBlob((b) => res(b!), 'image/jpeg', 0.96)
      );

      const liveVideoBlob = await harvestLiveClip();

      setSnapAtSlot({
        slotIndex: targetSlot,
        stillDataUrl,
        stillBlob,
        liveVideoBlob,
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
      harvestLiveClip,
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
    [countdown, executeShutterForSlot, isCapturing, settings.countdown_seconds]
  );

  useEffect(() => {
    if (retakeTargetSlot === null && snaps.length === 4 && !isCapturing) {
      const doneTimeout = setTimeout(() => {
        setIsAutoMode(false);
        stopCamera();
        navigate('/review');
      }, 650);
      return () => clearTimeout(doneTimeout);
    }
  }, [isCapturing, navigate, retakeTargetSlot, snaps.length, stopCamera]);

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
    };
  }, []);

  return (
    <div className="min-h-screen flex flex-col relative overflow-hidden">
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
            {[1, 2, 3, 4].map((num) => {
              const captured = snaps.find((s) => s.slotIndex === num);
              const isCurrent = nextSlotIndex === num;
              return (
                <div
                  key={num}
                  className={`flex-1 min-h-[78px] md:min-h-[112px] bg-[#D9D9D9] rounded-xl border-2 transition-all overflow-hidden relative flex items-center justify-center shadow-[3px_3px_0_rgba(16,16,20,0.28)] ${
                    isCurrent ? 'border-[#8B1232] ring-2 ring-[#8B1232]/40' : 'border-[#3D3D3F]'
                  }`}
                >
                  {captured ? (
                    <img
                      src={captured.stillDataUrl}
                      alt={`Snap ${num}`}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span className="text-2xl md:text-3xl font-semibold text-[#101014]">{num}</span>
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
                  <div className="absolute top-3 left-3 bg-[#4D674F] text-[#E9ECE9] px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-2 shadow">
                    <span>✌️ Peace Sign Terdeteksi ({holdProgress}%)</span>
                  </div>
                )}

                {countdown !== null && (
                  <div className="absolute inset-0 bg-[#101014]/35 flex items-center justify-center z-30">
                    <span className="text-8xl md:text-9xl font-black text-[#E9ECE9] drop-shadow-[0_4px_12px_rgba(0,0,0,0.6)]">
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
            <svg
              viewBox="974 765 22 25"
              className="w-5 h-5 shrink-0 fill-current"
              aria-hidden="true"
            >
              <path d="M991.268 774.624C990.652 773.651 989.527 773.096 988.348 773.261V769.324C988.348 767.491 986.874 766 985.062 766C983.251 766 981.777 767.491 981.777 769.324L982.188 773.547L981.348 770.005C980.686 768.284 978.767 767.442 977.076 768.121C975.392 768.796 974.57 770.715 975.225 772.417L977.73 778.927C976.357 780.049 975.753 781.524 976.619 783.07L979.083 787.472C979.61 788.415 980.603 789 981.674 789H990.915C992.296 789 993.5 788.037 993.815 786.673L995.047 781.328C995.098 781.104 995.124 780.874 995.124 780.645L995.125 777.5C995.125 775.48 993.182 774.026 991.268 774.624ZM992.968 780.645C992.968 780.711 992.961 780.778 992.946 780.843L991.714 786.189C991.625 786.574 991.296 786.844 990.915 786.844H981.674C981.383 786.844 981.111 786.681 980.964 786.419L978.5 782.017C978.295 781.651 978.382 781.178 978.703 780.917L979.9 779.939C980.017 779.843 980.101 779.713 980.14 779.567C980.179 779.42 980.17 779.266 980.116 779.124L977.237 771.643C976.672 770.176 978.79 769.362 979.335 770.779L982.021 777.758C982.073 777.894 982.165 778.01 982.285 778.093C982.405 778.175 982.547 778.219 982.692 778.219H983.214C983.611 778.219 983.933 777.897 983.933 777.5V769.324C983.933 767.78 986.192 767.778 986.192 769.324V777.5C986.192 777.897 986.514 778.219 986.911 778.219H987.219C987.616 778.219 987.937 777.897 987.937 777.5V776.242C987.937 775.114 989.58 775.112 989.58 776.242V777.5C989.58 777.897 989.902 778.219 990.299 778.219H990.607C991.004 778.219 991.325 777.897 991.325 777.5C991.325 776.372 992.968 776.37 992.968 777.5L992.968 780.645Z" />
            </svg>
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
