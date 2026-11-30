'use client';

import { useId } from 'react';
import type { MarkerStyleMode, VehicleType } from '@/lib/api/types';

interface VehicleMarkerProps {
  heading: number;
  online: boolean;
  vehicleType: VehicleType;
  markerStyle: MarkerStyleMode;
  label?: string;
}

type ResolvedMarkerKind =
  | 'arrow'
  | 'motorcycle'
  | 'car'
  | 'truck'
  | 'van'
  | 'asset';

function resolveMarkerKind(
  markerStyle: MarkerStyleMode,
  vehicleType: VehicleType,
): ResolvedMarkerKind {
  if (markerStyle === 'arrow') return 'arrow';
  if (markerStyle === 'auto-3d') return vehicleType;
  return markerStyle;
}

export function VehicleMarker({
  heading,
  online,
  vehicleType,
  markerStyle,
  label,
}: VehicleMarkerProps) {
  const uniqueId = useId().replace(/:/g, '');
  const motoGradientId = `moto-fairing-${uniqueId}`;
  const carGradientId = `car-body-${uniqueId}`;
  const truckGradientId = `truck-cargo-${uniqueId}`;

  const markerKind = resolveMarkerKind(markerStyle, vehicleType);
  const accentColor = online ? '#22d3ee' : '#94a3b8';
  const glowColor = online
    ? 'rgba(34,211,238,0.45)'
    : 'rgba(148,163,184,0.25)';

  return (
    <div className="relative flex flex-col items-center">
      <div
        style={{ transform: `rotate(${heading}deg)` }}
        className="relative flex items-center justify-center transition-transform duration-500"
      >
        <div
          className="absolute h-12 w-12 rounded-full blur-md"
          style={{ backgroundColor: glowColor }}
        />

        {markerKind === 'arrow' && (
          <svg
            width="38"
            height="38"
            viewBox="0 0 38 38"
            fill="none"
            className="drop-shadow-[0_6px_12px_rgba(0,0,0,0.85)]"
          >
            <path
              d="M19 4L31 32L19 26L7 32L19 4Z"
              fill={accentColor}
              stroke="#cffafe"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
          </svg>
        )}

        {markerKind === 'motorcycle' && (
          <svg
            width="42"
            height="54"
            viewBox="0 0 42 54"
            fill="none"
            className="drop-shadow-[0_10px_14px_rgba(0,0,0,0.9)]"
          >
            <path
              d="M16 7 L21 0 L26 7 Z"
              fill={
                online ? 'rgba(103,232,249,0.5)' : 'rgba(148,163,184,0.2)'
              }
            />
            <rect
              x="18"
              y="6"
              width="6"
              height="12"
              rx="3"
              fill="#0f172a"
              stroke="#334155"
              strokeWidth="1"
            />
            <rect
              x="17.5"
              y="36"
              width="7"
              height="13"
              rx="3.5"
              fill="#0f172a"
              stroke="#334155"
              strokeWidth="1"
            />
            <path
              d="M9 15 Q21 12 33 15"
              stroke="#cbd5e1"
              strokeWidth="2.8"
              strokeLinecap="round"
            />
            <circle cx="9.5" cy="15" r="1.8" fill={accentColor} />
            <circle cx="32.5" cy="15" r="1.8" fill={accentColor} />
            <path
              d="M15 12 C15 9 27 9 27 12 L26 22 L16 22 Z"
              fill={`url(#${motoGradientId})`}
              stroke={accentColor}
              strokeWidth="1.2"
            />
            <path
              d="M17.5 12 L24.5 12 L23.5 17 L18.5 17 Z"
              fill="#0ea5e9"
              opacity="0.55"
            />
            <rect
              x="15.5"
              y="21"
              width="11"
              height="10"
              rx="4"
              fill="#1e293b"
              stroke="#475569"
              strokeWidth="1"
            />
            <ellipse
              cx="21"
              cy="31"
              rx="5"
              ry="6.5"
              fill="#0f172a"
              stroke="#334155"
              strokeWidth="1"
            />
            <rect x="13.5" y="31" width="2" height="11" rx="1" fill="#64748b" />
            <rect x="26.5" y="31" width="2" height="11" rx="1" fill="#64748b" />
            <rect x="18.5" y="45" width="5" height="2" rx="1" fill="#f43f5e" />
            <defs>
              <linearGradient
                id={motoGradientId}
                x1="15"
                y1="9"
                x2="27"
                y2="22"
                gradientUnits="userSpaceOnUse"
              >
                <stop stopColor="#e2e8f0" />
                <stop offset="1" stopColor="#334155" />
              </linearGradient>
            </defs>
          </svg>
        )}

        {markerKind === 'car' && (
          <svg
            width="40"
            height="56"
            viewBox="0 0 40 56"
            fill="none"
            className="drop-shadow-[0_10px_14px_rgba(0,0,0,0.9)]"
          >
            <rect
              x="8"
              y="6"
              width="24"
              height="44"
              rx="7"
              fill={`url(#${carGradientId})`}
              stroke={accentColor}
              strokeWidth="1.2"
            />
            <rect x="5" y="18" width="3" height="5" rx="1.5" fill="#475569" />
            <rect x="32" y="18" width="3" height="5" rx="1.5" fill="#475569" />
            <path
              d="M11 16 L29 16 L27 24 L13 24 Z"
              fill="#0ea5e9"
              opacity="0.55"
            />
            <rect
              x="12"
              y="24"
              width="16"
              height="14"
              rx="3"
              fill="#1e293b"
              stroke="#475569"
              strokeWidth="0.9"
            />
            <path
              d="M13 38 L27 38 L29 44 L11 44 Z"
              fill="#0284c7"
              opacity="0.45"
            />
            <rect x="10" y="6.5" width="5" height="2.2" rx="1" fill="#e0f2fe" />
            <rect x="25" y="6.5" width="5" height="2.2" rx="1" fill="#e0f2fe" />
            <rect x="10" y="47.5" width="5" height="2" rx="1" fill="#f43f5e" />
            <rect x="25" y="47.5" width="5" height="2" rx="1" fill="#f43f5e" />
            <defs>
              <linearGradient
                id={carGradientId}
                x1="8"
                y1="6"
                x2="32"
                y2="50"
                gradientUnits="userSpaceOnUse"
              >
                <stop stopColor="#cbd5e1" />
                <stop offset="1" stopColor="#1e293b" />
              </linearGradient>
            </defs>
          </svg>
        )}

        {(markerKind === 'truck' || markerKind === 'van') && (
          <svg
            width="42"
            height="60"
            viewBox="0 0 42 60"
            fill="none"
            className="drop-shadow-[0_12px_16px_rgba(0,0,0,0.9)]"
          >
            <rect
              x="9"
              y="5"
              width="24"
              height="16"
              rx="5"
              fill="#334155"
              stroke={accentColor}
              strokeWidth="1.2"
            />
            <path
              d="M11 10 L31 10 L29 16 L13 16 Z"
              fill="#38bdf8"
              opacity="0.55"
            />
            <rect
              x="8"
              y="22"
              width="26"
              height="33"
              rx="3"
              fill={`url(#${truckGradientId})`}
              stroke="#64748b"
              strokeWidth="1.2"
            />
            <line
              x1="14"
              y1="24"
              x2="14"
              y2="53"
              stroke="#475569"
              strokeWidth="1"
            />
            <line
              x1="28"
              y1="24"
              x2="28"
              y2="53"
              stroke="#475569"
              strokeWidth="1"
            />
            <rect x="11" y="5.5" width="5" height="2" rx="1" fill="#e0f2fe" />
            <rect x="26" y="5.5" width="5" height="2" rx="1" fill="#e0f2fe" />
            <rect x="10" y="53" width="5" height="2" rx="1" fill="#f43f5e" />
            <rect x="27" y="53" width="5" height="2" rx="1" fill="#f43f5e" />
            <defs>
              <linearGradient
                id={truckGradientId}
                x1="8"
                y1="22"
                x2="34"
                y2="55"
                gradientUnits="userSpaceOnUse"
              >
                <stop stopColor="#e2e8f0" />
                <stop offset="1" stopColor="#475569" />
              </linearGradient>
            </defs>
          </svg>
        )}

        {markerKind === 'asset' && (
          <svg
            width="36"
            height="36"
            viewBox="0 0 36 36"
            fill="none"
            className="drop-shadow-[0_8px_12px_rgba(0,0,0,0.85)]"
          >
            <rect
              x="7"
              y="7"
              width="22"
              height="22"
              rx="6"
              fill="#1e293b"
              stroke={accentColor}
              strokeWidth="2"
            />
            <circle cx="18" cy="18" r="5" fill={accentColor} />
          </svg>
        )}
      </div>

      {label && (
        <span className="mt-1 rounded bg-[#090b0f]/85 px-1.5 py-0.5 text-[10px] font-semibold text-zinc-100 shadow backdrop-blur-sm">
          {label}
        </span>
      )}
    </div>
  );
}
