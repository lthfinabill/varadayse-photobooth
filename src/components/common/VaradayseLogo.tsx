import React from 'react';
import { Link } from 'react-router-dom';
import { useIndonesiaTime } from '../../hooks/useIndonesiaTime';

export const Header: React.FC = () => {
  return (
    <header className="w-full h-12 bg-[#3D3D3F] flex items-center justify-center px-4 shrink-0 z-30">
      <Link to="/" className="inline-flex items-center justify-center focus:outline-none">
        <img
          src="/assets/logos/varadayse-header.svg"
          alt="VARADAY6E"
          className="h-6 w-auto select-none pointer-events-none"
        />
      </Link>
    </header>
  );
};

export const LiveTimeBadge: React.FC = () => {
  const timeText = useIndonesiaTime();
  return (
    <footer className="w-full py-3 flex justify-center items-center shrink-0 z-20 pointer-events-none">
      <div className="bg-[#E9ECE9] px-3.5 py-0.5 text-[11px] md:text-xs text-[#101014] tracking-tight">
        <span className="font-bold">Live Time</span> ({timeText})
      </div>
    </footer>
  );
};
