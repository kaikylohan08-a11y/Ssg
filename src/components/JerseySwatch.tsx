import { useId } from 'react';
import type { TeamKit } from '../game/types';

interface JerseySwatchProps {
  kit: TeamKit;
  size?: number;
  number?: number;
  className?: string;
}

export function JerseySwatch({
  kit,
  size = 44,
  number = 10,
  className = '',
}: JerseySwatchProps) {
  const clipId = useId().replace(/:/g, '');
  const height = Math.round(size * 1.12);

  return (
    <svg
      width={size}
      height={height}
      viewBox="0 0 64 72"
      className={className}
      aria-label={`Uniforme ${kit.name}`}
    >
      <defs>
        <clipPath id={clipId}>
          <path d="M21 5 L12 9 L2 21 L12 29 L17 24 L17 50 L47 50 L47 24 L52 29 L62 21 L52 9 L43 5 Q32 13 21 5 Z" />
        </clipPath>
      </defs>

      {/* Shorts */}
      <path
        d="M17 52 L47 52 L49 67 L35 67 L32 59 L29 67 L15 67 Z"
        fill={kit.shorts}
        stroke="rgba(255,255,255,0.2)"
        strokeWidth="1.2"
      />

      {/* Shirt base */}
      <g clipPath={`url(#${clipId})`}>
        <rect x="0" y="0" width="64" height="52" fill={kit.primary} />
        {kit.stripe === 'VERTICAL' && (
          <>
            <rect x="16" y="0" width="6.5" height="52" fill={kit.secondary} />
            <rect x="28.75" y="0" width="6.5" height="52" fill={kit.secondary} />
            <rect x="41.5" y="0" width="6.5" height="52" fill={kit.secondary} />
          </>
        )}
        {kit.stripe === 'HORIZONTAL' && (
          <>
            <rect x="0" y="19" width="64" height="8" fill={kit.secondary} />
            <rect x="0" y="34" width="64" height="7" fill={kit.secondary} />
          </>
        )}
        {kit.stripe === 'SASH' && (
          <polygon points="10,0 24,0 54,52 40,52" fill={kit.secondary} />
        )}
        {/* Subtle shading */}
        <linearGradient id={`${clipId}-sh`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="rgba(0,0,0,0.24)" />
          <stop offset="45%" stopColor="rgba(255,255,255,0.10)" />
          <stop offset="100%" stopColor="rgba(0,0,0,0.26)" />
        </linearGradient>
        <rect x="0" y="0" width="64" height="52" fill={`url(#${clipId}-sh)`} />
      </g>

      {/* Shirt outline & collar trim */}
      <path
        d="M21 5 L12 9 L2 21 L12 29 L17 24 L17 50 L47 50 L47 24 L52 29 L62 21 L52 9 L43 5 Q32 13 21 5 Z"
        fill="none"
        stroke="rgba(255,255,255,0.28)"
        strokeWidth="1.4"
      />
      <path
        d="M21 5 Q32 13 43 5"
        fill="none"
        stroke={kit.secondary}
        strokeWidth="2.4"
        strokeLinecap="round"
      />

      {/* Crisp center number */}
      <text
        x="32"
        y="36"
        textAnchor="middle"
        fill={kit.numberColor}
        fontSize="16"
        fontWeight="900"
        fontFamily="system-ui, sans-serif"
        style={{ paintOrder: 'stroke', stroke: 'rgba(0,0,0,0.38)', strokeWidth: 2 }}
      >
        {number}
      </text>
    </svg>
  );
}
