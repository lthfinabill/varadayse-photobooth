import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Header, LiveTimeBadge } from '../components/common/VaradayseLogo';
import { useBooth } from '../contexts/BoothContext';

export const ReviewPage: React.FC = () => {
  const navigate = useNavigate();
  const { snaps, resetSession, setRetakeTargetSlot } = useBooth();

  const handleRetakeSingle = (slotIndex: number) => {
    setRetakeTargetSlot(slotIndex);
    navigate('/capture');
  };

  const handleRetakeAll = () => {
    resetSession();
    navigate('/capture');
  };

  return (
    <div className="min-h-screen flex flex-col relative overflow-hidden">
      <Header />

      {/* Latar 3 Blok Warna Vertikal */}
      <div aria-hidden="true" className="fixed inset-0 flex z-0 pointer-events-none">
        <div className="w-[18%] bg-[#4D674F]" />
        <div className="flex-1 bg-[#E9ECE9]" />
        <div className="w-[18%] bg-[#194765]" />
      </div>

      <main className="flex-1 relative z-10 max-w-5xl w-full mx-auto px-4 md:px-8 py-6 flex flex-col justify-center">
        <div className="text-center mb-6">
          <h1 className="text-3xl md:text-5xl font-semibold text-[#101014] tracking-tight inline-flex items-center gap-2">
            Review Your Snaps! <span aria-hidden="true">📸</span>
          </h1>
          <p className="text-[11px] md:text-xs text-[#101014] max-w-2xl mx-auto mt-1.5 leading-relaxed">
            Take a look at all 4 shots before heading to the Glam Studio!
            <br className="hidden sm:inline" /> Not feeling a pose? No worries! Just hit the{' '}
            <strong className="font-bold">Retake</strong> button on any photo you want to redo.
          </p>
        </div>

        <div className="flex flex-col lg:flex-row items-stretch justify-center gap-6">
          <div className="grid grid-cols-2 gap-4 sm:gap-6 flex-1 max-w-[540px] mx-auto w-full">
            {[1, 2, 3, 4].map((slotIndex) => {
              const photo = snaps.find((s) => s.slotIndex === slotIndex);
              return (
                <div key={slotIndex} className="flex flex-col">
                  <div className="aspect-[4/3] bg-[#D9D9D9] rounded-2xl border-[3px] border-[#3D3D3F] overflow-hidden flex items-center justify-center">
                    {photo ? (
                      <img
                        src={photo.stillDataUrl}
                        alt={`Shot ${slotIndex}`}
                        className="w-full h-full object-cover"
                      />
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
              className="btn-pop flex-1 min-h-[160px] lg:min-h-0 bg-[#3D3D3F] hover:bg-[#2f2f31] text-[#E9ECE9] p-5 flex flex-col justify-end text-left group"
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
