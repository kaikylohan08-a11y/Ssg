import type { CompetitionId, CompetitionInfo } from '../game/types';

interface LeagueMetaStyle {
  shortCode: string;
  flagType:
    | 'DE'
    | 'ES'
    | 'UK'
    | 'IT'
    | 'PT'
    | 'NL'
    | 'BR'
    | 'AR'
    | 'CL'
    | 'CO'
    | 'EC'
    | 'BO'
    | 'CONMEBOL'
    | 'UEFA'
    | 'WORLD';
  bgTop: string;
  bgBottom: string;
  ring: string;
  emblem: 'TROPHY' | 'STAR_BALL' | 'CROWN' | 'SHIELD' | 'GLOBE';
}

const LEAGUE_META: Record<CompetitionId, LeagueMetaStyle> = {
  alemao: {
    shortCode: 'BUN',
    flagType: 'DE',
    bgTop: '#b91c1c',
    bgBottom: '#18181b',
    ring: '#f87171',
    emblem: 'SHIELD',
  },
  espanhol: {
    shortCode: 'LAL',
    flagType: 'ES',
    bgTop: '#ea580c',
    bgBottom: '#991b1b',
    ring: '#fbbf24',
    emblem: 'STAR_BALL',
  },
  ingles: {
    shortCode: 'EPL',
    flagType: 'UK',
    bgTop: '#4c1d95',
    bgBottom: '#1e1b4b',
    ring: '#c084fc',
    emblem: 'CROWN',
  },
  italiano: {
    shortCode: 'SEA',
    flagType: 'IT',
    bgTop: '#1d4ed8',
    bgBottom: '#0f172a',
    ring: '#60a5fa',
    emblem: 'SHIELD',
  },
  portugues: {
    shortCode: 'LPT',
    flagType: 'PT',
    bgTop: '#047857',
    bgBottom: '#064e3b',
    ring: '#34d399',
    emblem: 'SHIELD',
  },
  holandes: {
    shortCode: 'ERE',
    flagType: 'NL',
    bgTop: '#ea580c',
    bgBottom: '#1e3a8a',
    ring: '#fb923c',
    emblem: 'STAR_BALL',
  },
  brasileiro: {
    shortCode: 'BRA',
    flagType: 'BR',
    bgTop: '#15803d',
    bgBottom: '#1e3a8a',
    ring: '#facc15',
    emblem: 'TROPHY',
  },
  argentino: {
    shortCode: 'ARG',
    flagType: 'AR',
    bgTop: '#0284c7',
    bgBottom: '#0f172a',
    ring: '#7dd3fc',
    emblem: 'TROPHY',
  },
  chileno: {
    shortCode: 'CHI',
    flagType: 'CL',
    bgTop: '#dc2626',
    bgBottom: '#1e3a8a',
    ring: '#f8fafc',
    emblem: 'SHIELD',
  },
  colombiano: {
    shortCode: 'COL',
    flagType: 'CO',
    bgTop: '#ca8a04',
    bgBottom: '#1e3a8a',
    ring: '#facc15',
    emblem: 'STAR_BALL',
  },
  equatoriano: {
    shortCode: 'ECU',
    flagType: 'EC',
    bgTop: '#eab308',
    bgBottom: '#1d4ed8',
    ring: '#fde047',
    emblem: 'SHIELD',
  },
  boliviano: {
    shortCode: 'BOL',
    flagType: 'BO',
    bgTop: '#16a34a',
    bgBottom: '#991b1b',
    ring: '#facc15',
    emblem: 'SHIELD',
  },
  libertadores: {
    shortCode: 'LIB',
    flagType: 'CONMEBOL',
    bgTop: '#92400e',
    bgBottom: '#111827',
    ring: '#f2cb38',
    emblem: 'TROPHY',
  },
  sudamericana: {
    shortCode: 'SUD',
    flagType: 'CONMEBOL',
    bgTop: '#0369a1',
    bgBottom: '#0f172a',
    ring: '#38bdf8',
    emblem: 'TROPHY',
  },
  champions: {
    shortCode: 'UCL',
    flagType: 'UEFA',
    bgTop: '#1e3a8a',
    bgBottom: '#090d24',
    ring: '#93c5fd',
    emblem: 'STAR_BALL',
  },
  europa: {
    shortCode: 'UEL',
    flagType: 'UEFA',
    bgTop: '#c2410c',
    bgBottom: '#18181b',
    ring: '#fb923c',
    emblem: 'TROPHY',
  },
  selecoes: {
    shortCode: 'SEL',
    flagType: 'WORLD',
    bgTop: '#0f766e',
    bgBottom: '#1e1b4b',
    ring: '#f2cb38',
    emblem: 'GLOBE',
  },
};

export function LeagueFlag({ id }: { id: CompetitionId }) {
  const flag = LEAGUE_META[id]?.flagType ?? 'WORLD';
  return (
    <svg viewBox="0 0 24 16" className="w-5 h-3.5 rounded-[2px] border border-black/25 shrink-0" aria-hidden="true">
      {flag === 'BR' && (
        <>
          <rect width="24" height="16" fill="#16a34a" />
          <polygon points="12,2 21,8 12,14 3,8" fill="#facc15" />
          <circle cx="12" cy="8" r="3" fill="#1d4ed8" />
        </>
      )}
      {flag === 'AR' && (
        <>
          <rect width="24" height="5.3" y="0" fill="#38bdf8" />
          <rect width="24" height="5.4" y="5.3" fill="#ffffff" />
          <rect width="24" height="5.3" y="10.7" fill="#38bdf8" />
          <circle cx="12" cy="8" r="1.8" fill="#eab308" />
        </>
      )}
      {flag === 'DE' && (
        <>
          <rect width="24" height="5.3" y="0" fill="#111827" />
          <rect width="24" height="5.4" y="5.3" fill="#dc2626" />
          <rect width="24" height="5.3" y="10.7" fill="#facc15" />
        </>
      )}
      {flag === 'ES' && (
        <>
          <rect width="24" height="4" y="0" fill="#dc2626" />
          <rect width="24" height="8" y="4" fill="#facc15" />
          <rect width="24" height="4" y="12" fill="#dc2626" />
          <rect width="3" height="4" x="5" y="6" fill="#b91c1c" />
        </>
      )}
      {flag === 'UK' && (
        <>
          <rect width="24" height="16" fill="#1e3a8a" />
          <path d="M0 0 L24 16 M24 0 L0 16" stroke="#ffffff" strokeWidth="3" />
          <path d="M0 0 L24 16 M24 0 L0 16" stroke="#dc2626" strokeWidth="1.4" />
          <path d="M12 0 V16 M0 8 H24" stroke="#ffffff" strokeWidth="4.5" />
          <path d="M12 0 V16 M0 8 H24" stroke="#dc2626" strokeWidth="2.5" />
        </>
      )}
      {flag === 'IT' && (
        <>
          <rect width="8" height="16" x="0" fill="#16a34a" />
          <rect width="8" height="16" x="8" fill="#ffffff" />
          <rect width="8" height="16" x="16" fill="#dc2626" />
        </>
      )}
      {flag === 'PT' && (
        <>
          <rect width="9" height="16" x="0" fill="#15803d" />
          <rect width="15" height="16" x="9" fill="#dc2626" />
          <circle cx="9" cy="8" r="2.6" fill="#facc15" />
        </>
      )}
      {flag === 'NL' && (
        <>
          <rect width="24" height="5.3" y="0" fill="#dc2626" />
          <rect width="24" height="5.4" y="5.3" fill="#ffffff" />
          <rect width="24" height="5.3" y="10.7" fill="#1d4ed8" />
        </>
      )}
      {flag === 'CL' && (
        <>
          <rect width="24" height="8" y="0" fill="#ffffff" />
          <rect width="24" height="8" y="8" fill="#dc2626" />
          <rect width="9" height="8" x="0" y="0" fill="#1d4ed8" />
          <circle cx="4.5" cy="4" r="1.6" fill="#ffffff" />
        </>
      )}
      {flag === 'CO' && (
        <>
          <rect width="24" height="8" y="0" fill="#facc15" />
          <rect width="24" height="4" y="8" fill="#1d4ed8" />
          <rect width="24" height="4" y="12" fill="#dc2626" />
        </>
      )}
      {flag === 'EC' && (
        <>
          <rect width="24" height="8" y="0" fill="#facc15" />
          <rect width="24" height="4" y="8" fill="#1d4ed8" />
          <rect width="24" height="4" y="12" fill="#dc2626" />
          <circle cx="12" cy="7.5" r="2" fill="#92400e" />
        </>
      )}
      {flag === 'BO' && (
        <>
          <rect width="24" height="5.3" y="0" fill="#dc2626" />
          <rect width="24" height="5.4" y="5.3" fill="#facc15" />
          <rect width="24" height="5.3" y="10.7" fill="#16a34a" />
        </>
      )}
      {flag === 'CONMEBOL' && (
        <>
          <rect width="24" height="16" fill="#0f172a" />
          <circle cx="12" cy="8" r="5" fill="#f2cb38" />
          <circle cx="12" cy="8" r="3" fill="#1e3a8a" />
        </>
      )}
      {flag === 'UEFA' && (
        <>
          <rect width="24" height="16" fill="#1e3a8a" />
          <circle cx="12" cy="8" r="4.5" fill="none" stroke="#facc15" strokeWidth="1.4" strokeDasharray="2 1.5" />
        </>
      )}
      {flag === 'WORLD' && (
        <>
          <rect width="24" height="16" fill="#0f766e" />
          <circle cx="12" cy="8" r="4.8" fill="#38bdf8" />
          <path d="M8 8h8M12 3.2v9.6" stroke="#15803d" strokeWidth="1.5" />
        </>
      )}
    </svg>
  );
}

interface LeagueLogoProps {
  competition: CompetitionInfo;
  size?: number;
}

export function LeagueLogo({ competition, size = 28 }: LeagueLogoProps) {
  const meta = LEAGUE_META[competition.id];
  const gradId = `lg-${competition.id}-${size}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      aria-hidden="true"
      className="shrink-0 drop-shadow-[0_2px_6px_rgba(0,0,0,0.35)]"
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={meta.bgTop} />
          <stop offset="100%" stopColor={meta.bgBottom} />
        </linearGradient>
      </defs>

      {/* Outer medallion ring */}
      <circle cx="24" cy="24" r="21" fill={`url(#${gradId})`} stroke={meta.ring} strokeWidth="2.4" />
      <circle cx="24" cy="24" r="17.5" stroke="rgba(255,255,255,0.22)" strokeWidth="1" />

      {/* Center Emblem */}
      {meta.emblem === 'TROPHY' && (
        <g stroke="#ffffff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M17 14h14v7c0 4-3 7-7 7s-7-3-7-7v-7z" fill={meta.ring} fillOpacity="0.9" />
          <path d="M17 16h-3c0 3 1.2 4.8 3 5.2" />
          <path d="M31 16h3c0 3-1.2 4.8-3 5.2" />
          <path d="M24 28v5M19 33h10" />
        </g>
      )}

      {meta.emblem === 'CROWN' && (
        <g stroke="#ffffff" strokeWidth="1.7" strokeLinejoin="round">
          <path
            d="M13 30L15.5 18L20.5 23L24 14L27.5 23L32.5 18L35 30H13Z"
            fill={meta.ring}
            fillOpacity="0.92"
          />
          <rect x="14" y="31.5" width="20" height="3" rx="1.2" fill="#ffffff" stroke="none" />
        </g>
      )}

      {meta.emblem === 'STAR_BALL' && (
        <g>
          <circle cx="24" cy="22" r="9.2" fill="#ffffff" />
          <polygon
            points="24,15 26.5,19.5 31.2,20 27.6,23.2 28.6,27.8 24,25.4 19.4,27.8 20.4,23.2 16.8,20 21.5,19.5"
            fill={meta.bgBottom}
          />
        </g>
      )}

      {meta.emblem === 'SHIELD' && (
        <g>
          <path
            d="M24 12 L34 15.5 V24 C34 29.8 29.6 33.8 24 36 C18.4 33.8 14 29.8 14 24 V15.5 L24 12 Z"
            fill="#ffffff"
            fillOpacity="0.94"
          />
          <path
            d="M24 14.5 L31.5 17.2 V24 C31.5 28.4 28.1 31.5 24 33.3 C19.9 31.5 16.5 28.4 16.5 24 V17.2 L24 14.5 Z"
            fill={meta.bgTop}
          />
          <circle cx="24" cy="23.5" r="3.6" fill={meta.ring} />
        </g>
      )}

      {meta.emblem === 'GLOBE' && (
        <g stroke="#ffffff" strokeWidth="1.6" fill="none">
          <circle cx="24" cy="22" r="9.5" fill={meta.ring} fillOpacity="0.3" />
          <ellipse cx="24" cy="22" rx="4.5" ry="9.5" />
          <path d="M14.8 22H33.2M16.5 17.5H31.5M16.5 26.5H31.5" />
        </g>
      )}

      {/* Subtle bottom code band for large sizes */}
      {size >= 44 && (
        <g>
          <rect x="11" y="34.5" width="26" height="9" rx="4.5" fill="#090d16" fillOpacity="0.88" stroke={meta.ring} strokeWidth="0.9" />
          <text
            x="24"
            y="41.2"
            textAnchor="middle"
            fill="#ffffff"
            className="font-display text-[8.5px] font-extrabold tracking-wider"
          >
            {meta.shortCode}
          </text>
        </g>
      )}
    </svg>
  );
}
