'use client';

import { useId } from 'react';

export interface BrandLogoProps {
  size?: number;
  className?: string;
}

export function GeoPulseLogo({ size = 32, className = '' }: BrandLogoProps) {
  const uniqueId = useId().replace(/:/g, '');
  const backgroundGradientId = `gp-bg-${uniqueId}`;
  const borderGradientId = `gp-border-${uniqueId}`;
  const pulseGradientId = `gp-pulse-${uniqueId}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-label="GeoPulse logo"
      className={`shrink-0 drop-shadow-[0_0_12px_rgba(34,211,238,0.45)] ${className}`.trim()}
    >
      <defs>
        <linearGradient
          id={backgroundGradientId}
          x1="8"
          y1="6"
          x2="56"
          y2="58"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#111922" />
          <stop offset="100%" stopColor="#090c10" />
        </linearGradient>
        <linearGradient
          id={borderGradientId}
          x1="6"
          y1="6"
          x2="58"
          y2="58"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#22d3ee" stopOpacity="0.6" />
          <stop offset="100%" stopColor="#10b981" stopOpacity="0.5" />
        </linearGradient>
        <linearGradient
          id={pulseGradientId}
          x1="11"
          y1="32"
          x2="53"
          y2="32"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#10b981" />
          <stop offset="50%" stopColor="#22d3ee" />
          <stop offset="100%" stopColor="#34d399" />
        </linearGradient>
      </defs>
      <rect
        x="2"
        y="2"
        width="60"
        height="60"
        rx="15"
        fill={`url(#${backgroundGradientId})`}
        stroke={`url(#${borderGradientId})`}
        strokeWidth="2"
      />
      <circle
        cx="32"
        cy="32"
        r="21"
        stroke="#10b981"
        strokeOpacity="0.26"
        strokeWidth="1.5"
      />
      <circle
        cx="32"
        cy="32"
        r="14"
        stroke="#10b981"
        strokeOpacity="0.5"
        strokeWidth="1.5"
      />
      <path
        d="M32 7V13M32 51V57M7 32H11M53 32H57"
        stroke="#10b981"
        strokeOpacity="0.55"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
      <path
        d="M11 32H20L24 20L30 44L36 24L40 32H53"
        stroke={`url(#${pulseGradientId})`}
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function RadarLogo({ size = 36, className }: BrandLogoProps) {
  return <GeoPulseLogo size={size} className={className} />;
}

export function PulseWaveLogo({ size = 28, className }: BrandLogoProps) {
  return <GeoPulseLogo size={size} className={className} />;
}
