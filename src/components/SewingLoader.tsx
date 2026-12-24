import React from 'react';

interface SewingLoaderProps {
  label?: string;
}

/**
 * Preserved signature 4-wheel sewing machine loader modernized for both light and dark silk themes.
 */
export const SewingLoader: React.FC<SewingLoaderProps> = ({
  label = 'Preparing Shravani Atelier…',
}) => {
  const Wheel = ({
    cx,
    cy,
    r,
    reverse = false,
  }: {
    cx: number;
    cy: number;
    r: number;
    reverse?: boolean;
  }) => (
    <g
      className={reverse ? 'sewing-wheel-spin-reverse' : 'sewing-wheel-spin'}
      style={{ transformOrigin: `${cx}px ${cy}px` }}
    >
      <circle cx={cx} cy={cy} r={r} fill="none" stroke="currentColor" strokeWidth="3.5" />
      <circle cx={cx} cy={cy} r={r * 0.28} fill="currentColor" />
      {[0, 60, 120, 180, 240, 300].map((deg) => (
        <line
          key={deg}
          x1={cx}
          y1={cy}
          x2={cx + Math.cos((deg * Math.PI) / 180) * (r - 2)}
          y2={cy + Math.sin((deg * Math.PI) / 180) * (r - 2)}
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
      ))}
    </g>
  );

  return (
    <div className="flex flex-col items-center justify-center gap-4 p-8 text-center">
      <div className="relative flex h-32 w-44 items-center justify-center rounded-2xl border border-border bg-surface shadow-lg">
        <svg viewBox="0 0 220 140" className="h-28 w-40 text-brand">
          {/* Silk thread path */}
          <path
            d="M42 26 Q110 8 158 30 T178 88"
            fill="none"
            stroke="#C2881E"
            strokeWidth="2.5"
            strokeDasharray="6 4"
          />
          {/* Classic sewing machine body */}
          <path
            d="M36 96 H178 V108 Q178 114 170 114 H44 Q36 114 36 108 Z"
            fill="currentColor"
            opacity="0.9"
          />
          <path
            d="M48 96 V52 Q48 34 68 34 H158 Q174 34 174 52 V64 H158 V54 Q158 48 150 48 H84 Q74 48 74 58 V96 Z"
            fill="currentColor"
          />
          {/* Needle */}
          <line x1="166" y1="64" x2="166" y2="94" stroke="#C2881E" strokeWidth="3" strokeLinecap="round" />
          {/* Four synchronized wheels */}
          <g className="text-gold">
            <Wheel cx={34} cy={58} r={14} />
            <Wheel cx={108} cy={70} r={11} reverse />
            <Wheel cx={66} cy={122} r={10} />
            <Wheel cx={154} cy={122} r={10} reverse />
          </g>
        </svg>
      </div>
      <p className="font-serif text-lg font-semibold text-ink">{label}</p>
      <p className="text-xs tracking-wide text-ink-muted uppercase">KS Town · Bengaluru</p>
    </div>
  );
};
