import React, { useCallback, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Header, LiveTimeBadge } from "../components/common/VaradayseLogo";
import { PHOTO_COUNTS, PHOTO_LAYOUTS } from "../config/photoLayouts";
import { useBooth } from "../contexts/BoothContext";
import { PhotoCount } from "../types/booth";

export const ChoosePhotoCountPage: React.FC = () => {
  const navigate = useNavigate();
  const { enabledPhotoCounts, setPhotoCount, resetSession } = useBooth();

  const startSession = useCallback(
    (count: PhotoCount, replace = false) => {
      resetSession();
      setPhotoCount(count);
      navigate("/capture", { replace });
    },
    [navigate, resetSession, setPhotoCount],
  );

  // Jika admin hanya mengaktifkan satu pilihan, langsung masuk ke sesi foto.
  useEffect(() => {
    if (enabledPhotoCounts.length === 1)
      startSession(enabledPhotoCounts[0], true);
  }, [enabledPhotoCounts, startSession]);

  return (
    <div className="min-h-screen flex flex-col relative overflow-hidden">
      <Header />

      {/* Latar tiga blok warna sesuai desain */}
      <div
        aria-hidden="true"
        className="fixed inset-0 flex z-0 pointer-events-none"
      >
        <div className="w-[5%] sm:w-[12%] lg:w-[18%] bg-[#8B1232]" />
        <div className="flex-1 bg-[#E9ECE9]" />
        <div className="w-[5%] sm:w-[12%] lg:w-[18%] bg-[#382F29]" />
      </div>

      <main className="flex-1 relative z-10 w-full max-w-[980px] mx-auto px-6 py-8 md:py-10 flex flex-col items-center">
        <h1 className="text-[1.7rem] leading-tight sm:text-4xl md:text-6xl font-semibold text-center tracking-tight">
          Choose your Option! <span aria-hidden="true">✨</span>
        </h1>
        <p className="mt-3 max-w-[440px] text-center text-[11px] md:text-xs leading-snug">
          Choose your photo set <strong>and get ready to strike a pose!</strong>{" "}
          Go for a single shot for a quick snap session or up to 6 shots for extra
          moments to keep.
        </p>

        <div className="flex-1 w-full flex items-center justify-center">
          <div className="w-full md:w-[calc(100%+3rem)] grid grid-cols-1 md:grid-cols-2 gap-x-14 gap-y-6 md:gap-y-12 py-6 md:py-10">
            {PHOTO_COUNTS.filter((count) =>
              enabledPhotoCounts.includes(count),
            ).map((count) => (
              <div key={count} className="flex flex-col items-center">
                <button
                  type="button"
                  onClick={() => startSession(count)}
                  className="btn-pop w-full h-[68px] sm:h-[84px] md:h-[92px] rounded-xl border-[3px] border-dashed border-[#3D3D3F] bg-[#E9ECE9] text-[#3D3D3F] text-3xl md:text-4xl font-light shadow-[0_9px_0_rgba(16,16,20,0.28)] focus:outline-none focus-visible:ring-4 focus-visible:ring-[#8B1232]/40"
                >
                  {PHOTO_LAYOUTS[count].title}
                </button>
                <p className="mt-5 md:mt-6 text-sm text-center text-[#101014]">
                  {PHOTO_LAYOUTS[count].tagline}
                </p>
              </div>
            ))}
          </div>
        </div>
      </main>

      <LiveTimeBadge />
    </div>
  );
};
