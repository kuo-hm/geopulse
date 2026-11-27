'use client';

export function RadarLogo({ size = 36 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      className="shrink-0 drop-shadow-[0_0_12px_rgba(16,185,129,0.55)]"
    >
      <circle cx="20" cy="20" r="18" stroke="#10b981" strokeOpacity="0.25" strokeWidth="1.2" />
      <circle cx="20" cy="20" r="13" stroke="#10b981" strokeOpacity="0.45" strokeWidth="1.2" />
      <circle cx="20" cy="20" r="8" stroke="#10b981" strokeOpacity="0.7" strokeWidth="1.4" />
      <path
        d="M20 20L31 11"
        stroke="#34d399"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <circle cx="20" cy="20" r="3" fill="#10b981" />
    </svg>
  );
}

export function PulseWaveLogo({ size = 28 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      className="shrink-0 drop-shadow-[0_0_10px_rgba(34,211,238,0.55)]"
    >
      <path
        d="M3 16H8.5L11.5 7L16 25L20.5 11L23.5 16H29"
        stroke="#22d3ee"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
