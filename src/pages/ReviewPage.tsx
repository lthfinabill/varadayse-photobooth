import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Header, LiveTimeBadge } from '../components/common/VaradayseLogo';
import { photoSlotNumbers } from '../config/photoLayouts';
import { useBooth } from '../contexts/BoothContext';
import { CapturedSnap } from '../types/booth';

/** Menampilkan klip live (berputar terus) jika ada, atau foto diam jika tidak. */
const SnapPreview: React.FC<{ snap: CapturedSnap; alt: string }> = ({ snap, alt }) => {
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
    if (!snap.liveVideoBlob) {
      setVideoUrl(null);
      return;
    }
    const url = URL.createObjectURL(snap.liveVideoBlob);
    setVideoUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [snap.liveVideoBlob]);

  if (!videoUrl || failed) {
    return <img src={snap.stillDataUrl} alt={alt} className="w-full h-full object-cover" />;
  }

  return (
    <>
      <video
        key={videoUrl}
        src={videoUrl}
        poster={snap.stillDataUrl}
        aria-label={alt}
        autoPlay
        muted
        loop
        playsInline
        onEnded={(e) => {
          // Klip MediaRecorder kadang tanpa durasi, jadi `loop` saja tidak selalu andal.
          e.currentTarget.currentTime = 0;
          e.currentTarget.play().catch(() => {});
        }}
        onError={() => setFailed(true)}
        className="w-full h-full object-cover"
        // Foto diam kamera depan dicerminkan, klip videonya tidak.
        style={snap.liveMirrored ? { transform: 'scaleX(-1)' } : undefined}
      />
      <span className="absolute top-2 left-2 rounded-full bg-black/55 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-white">
        LIVE
      </span>
    </>
  );
};

export const ReviewPage: React.FC = () => {
  const navigate = useNavigate();
  const { snaps, resetSession, setRetakeTargetSlot, photoCount } = useBooth();
  const totalPhotos = photoCount ?? 4;

  const handleRetakeSingle = (slotIndex: number) => {
    setRetakeTargetSlot(slotIndex);
    navigate('/capture');
  };

  const handleRetakeAll = () => {
    resetSession();
    navigate('/capture');
  };

  return (
    <div className="min-h-app flex flex-col relative overflow-hidden">
      <Header />

      {/* Latar 3 Blok Warna Vertikal */}
      <div aria-hidden="true" className="fixed inset-0 flex z-0 pointer-events-none">
        <div className="w-[5%] sm:w-[12%] lg:w-[18%] bg-[#4D674F]" />
        <div className="flex-1 bg-[#E9ECE9]" />
        <div className="w-[5%] sm:w-[12%] lg:w-[18%] bg-[#194765]" />
      </div>

      <main className="flex-1 relative z-10 max-w-5xl w-full mx-auto px-6 md:px-8 py-6 flex flex-col justify-center">
        <div className="text-center mb-6">
          <h1 className="text-3xl md:text-5xl font-semibold text-[#101014] tracking-tight inline-flex items-center gap-2">
            Review Your Snaps! <span aria-hidden="true">📸</span>
          </h1>
          <p className="text-[11px] md:text-xs text-[#101014] max-w-2xl mx-auto mt-1.5 leading-relaxed">
            Take a look at {totalPhotos === 1 ? 'your shot' : `all ${totalPhotos} shots`} before heading to the
            Glam Studio!
            <br className="hidden sm:inline" /> Not feeling a pose? No worries! Just hit the{' '}
            <strong className="font-bold">Retake</strong> button on any photo you want to redo.
          </p>
        </div>

        <div className="flex flex-col lg:flex-row items-stretch justify-center gap-6 lg:gap-8">
          <div
            className={`grid gap-4 sm:gap-6 flex-1 mx-auto lg:mx-0 w-full ${
              {
                1: 'grid-cols-1 max-w-[320px]',
                3: 'grid-cols-2 max-w-[540px]',
                4: 'grid-cols-2 max-w-[540px]',
                6: 'grid-cols-2 sm:grid-cols-3 max-w-[540px] sm:max-w-[680px]',
              }[totalPhotos]
            }`}
          >
            {photoSlotNumbers(totalPhotos).map((slotIndex) => {
              const photo = snaps.find((s) => s.slotIndex === slotIndex);
              return (
                <div
                  key={slotIndex}
                  className={`flex flex-col ${
                    totalPhotos === 3 && slotIndex === 3 ? 'col-span-2 w-1/2 mx-auto' : ''
                  }`}
                >
                  <div className="relative aspect-[4/3] bg-[#D9D9D9] rounded-2xl border-[3px] border-[#3D3D3F] overflow-hidden flex items-center justify-center">
                    {photo ? (
                      <SnapPreview snap={photo} alt={`Shot ${slotIndex}`} />
                    ) : (
                      <span className="text-5xl font-semibold text-[#101014]">{slotIndex}</span>
                    )}
                  </div>
                  <button
                    onClick={() => handleRetakeSingle(slotIndex)}
                    className="btn-pop mt-2 w-full bg-[#101014] hover:bg-[#27272c] text-[#E9ECE9] text-xs md:text-sm font-semibold py-2 px-3"
                  >
                    Retake this Photo.
                  </button>
                </div>
              );
            })}
          </div>

          <div className="w-full lg:w-[270px] bg-[#D9D9D9] p-3 flex flex-col gap-3 shrink-0">
            <button
              onClick={handleRetakeAll}
              className="btn-pop w-full bg-[#8B1232] hover:bg-[#730e29] text-[#E9ECE9] py-3.5 px-4 text-lg font-medium text-center"
            >
              Retake all photo
            </button>

            <button
              onClick={() => navigate('/editor')}
              className="btn-pop flex-1 min-h-[96px] lg:min-h-[160px] bg-[#3D3D3F] hover:bg-[#2f2f31] text-[#E9ECE9] p-5 flex flex-col justify-end text-left group"
            >
              <span className="text-xl md:text-2xl leading-snug font-normal group-hover:translate-x-1 transition-transform">
                Next Stop:
                <br />
                <strong className="font-semibold">The Deco Studio!</strong>
              </span>
            </button>
          </div>
        </div>
      </main>

      <LiveTimeBadge />
    </div>
  );
};
