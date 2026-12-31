import type { TeamKit } from '../game/types';

interface TeamCrestProps {
  kit: TeamKit;
  size?: number;
}

export function TeamCrest({ kit, size = 36 }: TeamCrestProps) {
  const clipId = `crest-${kit.id}-${size}`;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 44"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <defs>
        <clipPath id={clipId}>
          <path d="M20 2 L37 7 V22 C37 32.5 29.2 38.8 20 42 C10.8 38.8 3 32.5 3 22 V7 L20 2 Z" />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clipId})`}>
        <rect x="0" y="0" width="40" height="44" fill={kit.primary} />
        {kit.stripe === 'HORIZONTAL' && (
          <>
            <rect x="0" y="10" width="40" height="7" fill={kit.secondary} />
            <rect x="0" y="24" width="40" height="7" fill={kit.secondary} />
          </>
        )}
        {kit.stripe === 'VERTICAL' && (
          <>
            <rect x="10" y="0" width="6" height="44" fill={kit.secondary} />
            <rect x="24" y="0" width="6" height="44" fill={kit.secondary} />
          </>
        )}
        {kit.stripe === 'SOLID' && (
          <path d="M0 0 H40 V12 L0 18 Z" fill={kit.secondary} opacity="0.92" />
        )}
        {kit.stripe === 'SASH' && (
          <path d="M26 0 L40 0 L14 44 L0 44 Z" fill={kit.secondary} opacity="0.92" />
        )}
      </g>
      <path
        d="M20 2 L37 7 V22 C37 32.5 29.2 38.8 20 42 C10.8 38.8 3 32.5 3 22 V7 L20 2 Z"
        stroke="rgba(255,255,255,0.85)"
        strokeWidth="2"
      />
      <text
        x="20"
        y="26"
        textAnchor="middle"
        fontFamily="Barlow Condensed, sans-serif"
        fontWeight="800"
        fontSize="12.5"
        fill={kit.stripe === 'SOLID' ? kit.numberColor : '#FFFFFF'}
        stroke="rgba(0,0,0,0.45)"
        strokeWidth="2.5"
        paintOrder="stroke"
      >
        {kit.shortName}
      </text>
    </svg>
  );
}
