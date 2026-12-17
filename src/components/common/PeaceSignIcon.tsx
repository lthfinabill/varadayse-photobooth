import React from 'react';

interface Props {
  size?: number;
  className?: string;
  strokeWidth?: number;
}

/** Ikon tangan peace sign (✌) bergaya garis, selaras dengan ikon lucide-react. */
export const PeaceSignIcon: React.FC<Props> = ({ size = 24, className, strokeWidth = 2 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <path d="M9.6 11.4 L7.4 4.6 a1.5 1.5 0 0 1 2.85-.9 L12 10.4" />
    <path d="M12.1 10.4 L14.3 3.6 a1.5 1.5 0 0 1 2.85.9 L15.2 11.4" />
    <path d="M9.6 11.4 c-1.7 1-2.6 2.6-2.1 4.6 l.9 3 c.5 1.7 2 2.7 3.8 2.7 h2.2 c2.8 0 4.7-2.1 4.7-4.9 v-2.9 c0-1.3-1.1-2.1-2.3-1.7 l-1.2.4" />
    <path d="M9.7 15.6 c1.2.7 2.6.8 4 .3" />
  </svg>
);
