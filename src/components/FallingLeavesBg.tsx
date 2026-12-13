import React from 'react';

interface LeafSpec {
  id: number;
  leftPercent: number;
  size: number;
  fallDuration: number;
  fallDelay: number;
  swayDuration: number;
  swayDelay: number;
  opacity: number;
  fill: string;
  stroke: string;
  variant: 0 | 1 | 2;
}

const LEAVES: LeafSpec[] = [
  { id: 1, leftPercent: 4, size: 34, fallDuration: 23, fallDelay: -4, swayDuration: 7.2, swayDelay: -1, opacity: 0.28, fill: '#5B8439', stroke: '#385322', variant: 0 },
  { id: 2, leftPercent: 12, size: 24, fallDuration: 19, fallDelay: -11, swayDuration: 6.1, swayDelay: -2, opacity: 0.22, fill: '#79A452', stroke: '#496B2E', variant: 1 },
  { id: 3, leftPercent: 21, size: 38, fallDuration: 27, fallDelay: -2, swayDuration: 8.4, swayDelay: -3, opacity: 0.24, fill: '#496B2E', stroke: '#2F461D', variant: 2 },
  { id: 4, leftPercent: 30, size: 26, fallDuration: 21, fallDelay: -15, swayDuration: 6.8, swayDelay: 0, opacity: 0.2, fill: '#8DB862', stroke: '#496B2E', variant: 0 },
  { id: 5, leftPercent: 39, size: 30, fallDuration: 25, fallDelay: -8, swayDuration: 7.9, swayDelay: -4, opacity: 0.22, fill: '#648F40', stroke: '#385322', variant: 1 },
  { id: 6, leftPercent: 48, size: 22, fallDuration: 18, fallDelay: -13, swayDuration: 5.8, swayDelay: -1.5, opacity: 0.18, fill: '#7AA654', stroke: '#385322', variant: 2 },
  { id: 7, leftPercent: 57, size: 36, fallDuration: 28, fallDelay: -6, swayDuration: 8.8, swayDelay: -2.5, opacity: 0.24, fill: '#547B34', stroke: '#2F461D', variant: 0 },
  { id: 8, leftPercent: 66, size: 28, fallDuration: 20, fallDelay: -17, swayDuration: 6.5, swayDelay: -0.5, opacity: 0.22, fill: '#82AE5A', stroke: '#496B2E', variant: 1 },
  { id: 9, leftPercent: 75, size: 34, fallDuration: 24, fallDelay: -9, swayDuration: 7.4, swayDelay: -3.5, opacity: 0.26, fill: '#4E7330', stroke: '#2F461D', variant: 2 },
  { id: 10, leftPercent: 84, size: 25, fallDuration: 22, fallDelay: -14, swayDuration: 6.3, swayDelay: -2, opacity: 0.22, fill: '#6E9A48', stroke: '#385322', variant: 0 },
  { id: 11, leftPercent: 92, size: 38, fallDuration: 26, fallDelay: -3, swayDuration: 8.1, swayDelay: -1, opacity: 0.28, fill: '#5B8439', stroke: '#385322', variant: 1 },
  { id: 12, leftPercent: 16, size: 28, fallDuration: 30, fallDelay: -22, swayDuration: 9.0, swayDelay: -4, opacity: 0.2, fill: '#94BC69', stroke: '#496B2E', variant: 2 },
  { id: 13, leftPercent: 62, size: 24, fallDuration: 23, fallDelay: -19, swayDuration: 6.9, swayDelay: -2.2, opacity: 0.2, fill: '#5F8A3B', stroke: '#385322', variant: 0 },
  { id: 14, leftPercent: 88, size: 30, fallDuration: 19, fallDelay: -7, swayDuration: 6.2, swayDelay: -0.8, opacity: 0.24, fill: '#79A452', stroke: '#385322', variant: 2 },
];

function LeafSvg({
  variant,
  fill,
  stroke,
}: {
  variant: 0 | 1 | 2;
  fill: string;
  stroke: string;
}) {
  if (variant === 0) {
    // Classic slender botanical leaf with crisp central vein & side ribs
    return (
      <svg viewBox="0 0 48 64" fill="none" className="w-full h-full">
        <path
          d="M24 4C37 14 43 29 37 44C34 51 28 56 24 59C20 56 14 51 11 44C5 29 11 14 24 4Z"
          fill={fill}
          stroke={stroke}
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <path
          d="M24 7V62M24 22L32 17M24 31L15 26M24 40L33 35M24 47L17 42"
          stroke={stroke}
          strokeWidth="1.2"
          strokeLinecap="round"
          opacity="0.85"
        />
      </svg>
    );
  }
  if (variant === 1) {
    // Curved organic olive/laurel leaf
    return (
      <svg viewBox="0 0 52 58" fill="none" className="w-full h-full">
        <path
          d="M42 6C24 8 10 20 8 38C7 45 10 50 13 52C29 52 44 40 46 20C47 13 45 9 42 6Z"
          fill={fill}
          stroke={stroke}
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <path
          d="M10 54C18 40 28 24 40 9M22 36L16 28M29 27L38 25M24 33L33 34"
          stroke={stroke}
          strokeWidth="1.2"
          strokeLinecap="round"
          opacity="0.85"
        />
      </svg>
    );
  }
  // Delicate birch-style serrated leaf
  return (
    <svg viewBox="0 0 52 60" fill="none" className="w-full h-full">
      <path
        d="M26 5C35 12 44 24 42 38C40 47 33 52 26 54C19 52 12 47 10 38C8 24 17 12 26 5Z"
        fill={fill}
        stroke={stroke}
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path
        d="M26 8V58M26 24L35 19M26 28L17 23M26 38L36 33M26 42L16 37"
        stroke={stroke}
        strokeWidth="1.15"
        strokeLinecap="round"
        opacity="0.85"
      />
    </svg>
  );
}

export function FallingLeavesBg() {
  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none overflow-hidden z-0 select-none"
    >
      {LEAVES.map((leaf) => (
        <div
          key={leaf.id}
          className="leaf-fall-track absolute top-0"
          style={
            {
              left: `${leaf.leftPercent}%`,
              width: `${leaf.size}px`,
              height: `${Math.round(leaf.size * 1.25)}px`,
              '--fall-duration': `${leaf.fallDuration}s`,
              '--fall-delay': `${leaf.fallDelay}s`,
              '--leaf-opacity': leaf.opacity,
            } as React.CSSProperties
          }
        >
          <div
            className="leaf-sway-body w-full h-full"
            style={
              {
                '--sway-duration': `${leaf.swayDuration}s`,
                '--sway-delay': `${leaf.swayDelay}s`,
              } as React.CSSProperties
            }
          >
            <LeafSvg variant={leaf.variant} fill={leaf.fill} stroke={leaf.stroke} />
          </div>
        </div>
      ))}
    </div>
  );
}
