import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Header, LiveTimeBadge } from '../components/common/VaradayseLogo';
import { useBooth } from '../contexts/BoothContext';

export const HomePage: React.FC = () => {
  const navigate = useNavigate();
  const { resetSession } = useBooth();
  const [showSoonInfo, setShowSoonInfo] = useState(false);

  const handleStrikeAPose = () => {
    resetSession();
    navigate('/choose');
  };

  return (
    <div className="min-h-app flex flex-col bg-[#E9ECE9] text-[#101014] relative overflow-hidden">
      <Header />

      {/* 4 Garis Vertikal di Sisi Kanan */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 right-[4%] sm:right-[6%] md:right-[8%] flex gap-2 sm:gap-5 md:gap-9 z-0"
      >
        <div className="w-3 sm:w-6 md:w-11 h-full bg-[#8B1232]" />
        <div className="w-3 sm:w-6 md:w-11 h-full bg-[#4D674F]" />
        <div className="w-3 sm:w-6 md:w-11 h-full bg-[#194765]" />
        <div className="w-3 sm:w-6 md:w-11 h-full bg-[#382F29]" />
      </div>

      <main className="flex-1 relative z-10 max-w-6xl w-full mx-auto px-6 md:px-14 flex flex-col justify-evenly md:justify-center py-8">
        {/* Logo Resmi Varadayse Home Black.svg diperbesar & diposisikan pas di tengah,
            dengan kotak PHOTOBOOTH (tidak bold) berada DI ATAS (depan) bagian bawah logo */}
        <div className="relative w-full flex flex-col items-center mb-0 md:mb-16 select-none">
          <img
            src="/assets/logos/varadayse-home-black.svg"
            alt="VARADAYSE"
            className="relative z-10 w-full max-w-[340px] sm:max-w-[580px] md:max-w-[860px] lg:max-w-[1040px] h-auto mx-auto"
          />

          <div className="relative z-20 -mt-3 sm:-mt-5 md:-mt-8 self-end md:mr-[6%] bg-[#D9D9D9] px-10 sm:px-20 md:px-28 py-2.5 md:py-4">
            <h1 className="font-normal text-2xl sm:text-4xl md:text-5xl tracking-[0.08em] text-[#101014]">
              PHOTOBOOTH
            </h1>
          </div>
        </div>

        <div className="flex flex-col gap-5 max-w-xl relative z-20">
          <div className="flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-6">
            <button
              onClick={handleStrikeAPose}
              className="btn-pop w-full sm:w-[270px] h-[64px] bg-[#E9ECE9] border-2 border-dashed border-[#3D3D3F] rounded-xl shadow-[0_4px_0_#9E9E9E] flex items-center justify-center text-lg md:text-xl tracking-wide text-[#3D3D3F]"
            >
              STRIKE A <span className="font-extrabold ml-1.5">POSE!</span>
            </button>

            <p className="text-xs md:text-[13px] leading-snug text-[#101014] max-w-[235px]">
              Skip the line, skip the downloads. Just pose, snap up to 6 times, pick your frame, and keep
              the memories. <strong className="font-bold">Easy as that!</strong>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <button
              onClick={() => setShowSoonInfo((v) => !v)}
              className="btn-pop w-full sm:w-[270px] h-[64px] bg-[#3D3D3F] hover:bg-[#2f2f31] text-[#E9ECE9] rounded-xl text-lg md:text-xl font-medium"
            >
              Soon
            </button>
            {showSoonInfo && (
              <span className="text-xs leading-snug max-w-[250px] bg-[#D9D9D9] px-3 py-2 rounded-lg border border-[#3D3D3F]">
                Event Mode & Instant Thermal Printing are on their way. Stay tuned!
              </span>
            )}
          </div>
        </div>
      </main>

      <LiveTimeBadge />
    </div>
  );
};
