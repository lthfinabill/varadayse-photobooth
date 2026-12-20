import React from 'react';
import { Link } from 'react-router-dom';
import { useIndonesiaTime } from '../../hooks/useIndonesiaTime';

/*
 * Header dan footer dipasang `fixed` supaya posisinya identik di semua halaman
 * (publik maupun admin), baik halaman pendek maupun yang bisa di-scroll.
 * Elemen spacer di alur normal menyisakan ruang setinggi keduanya.
 */
const HEADER_HEIGHT_CLASS = 'h-12';
const FOOTER_HEIGHT_CLASS = 'h-11';

export const Header: React.FC = () => {
  return (
    <>
      <header
        className={`fixed top-0 inset-x-0 ${HEADER_HEIGHT_CLASS} bg-[#3D3D3F] flex items-center justify-center px-4 z-40`}
      >
        <Link to="/" className="flex items-center justify-center focus:outline-none">
          <img
            src="/assets/logos/varadayse-header.svg"
            alt="VARADAYSE"
            width={143}
            height={24}
            className="block h-6 w-auto select-none pointer-events-none"
          />
        </Link>

        <Link
          to="/behind-us"
          className="absolute right-3 sm:right-4 top-1/2 -translate-y-1/2 bg-[#E9ECE9] hover:bg-white text-[#101014] text-[11px] sm:text-xs font-medium px-2.5 sm:px-3 py-1.5 leading-none transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E9ECE9]/70"
        >
          Behind Us
        </Link>
      </header>
      <div aria-hidden="true" className={`${HEADER_HEIGHT_CLASS} w-full shrink-0`} />
    </>
  );
};

export const LiveTimeBadge: React.FC = () => {
  const timeText = useIndonesiaTime();
  return (
    <>
      <div aria-hidden="true" className={`${FOOTER_HEIGHT_CLASS} w-full shrink-0`} />
      <footer
        className={`fixed bottom-0 inset-x-0 ${FOOTER_HEIGHT_CLASS} flex justify-center items-center z-30 pointer-events-none`}
      >
        <div className="bg-[#E9ECE9] px-3.5 py-0.5 text-[11px] md:text-xs text-[#101014] tracking-tight whitespace-nowrap">
          <span className="font-bold">Live Time</span> ({timeText})
        </div>
      </footer>
    </>
  );
};
