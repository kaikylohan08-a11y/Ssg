import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Clock,
  Play,
  Settings,
  Shirt,
  Sparkles,
  Trophy,
  User,
  Users,
} from 'lucide-react';
import { sound } from '../game/audio';
import {
  applyKitVariant,
  COMPETITIONS,
  getCompetitionById,
  getTeamById,
  getTeamsForCompetition,
} from '../game/leagues';
import {
  type CompetitionId,
  getStarBootOption,
  getStarEthnicityOption,
  type KitVariant,
  type StadiumStyle,
  STAR_BEARD_STYLE_LABELS,
  STAR_BOOT_OPTIONS,
  STAR_ETHNICITY_OPTIONS,
  STAR_HAIR_COLOR_OPTIONS,
  STAR_HAIR_STYLE_OPTIONS,
  STAR_JERSEY_STYLE_LABELS,
  STAR_POSITION_LABELS,
  type StarBeardStyle,
  type StarEthnicity,
  type StarJerseyStyle,
  type GrassHeight,
  type StarPlayerSave,
  type StarPosition,
  type TeamKit,
  type TimeOfDay,
  type Weather,
} from '../game/types';
import { AtmospherePicker, GrassHeightPicker, KitSelector, StadiumPicker } from './AtmospherePicker';
import { StarPlayerPreview3D } from './StarPlayerPreview3D';
import { TeamCrest } from './TeamCrest';

interface StarCareerHubProps {
  star: StarPlayerSave;
  timeOfDay: TimeOfDay;
  weather: Weather;
  stadiumStyle: StadiumStyle;
  grassHeight: GrassHeight;
  onChangeTimeOfDay: (v: TimeOfDay) => void;
  onChangeWeather: (v: Weather) => void;
  onChangeStadiumStyle: (v: StadiumStyle) => void;
  onChangeGrassHeight: (v: GrassHeight) => void;
  onUpdateStar: (next: StarPlayerSave) => void;
  onPlayMatch: () => void;
  onBack: () => void;
}

type StarTab = 'HOME' | 'SQUAD' | 'STADIUM' | 'TABLE' | 'SYSTEM';
type SystemSubTab = 'EDIT_PLAYER' | 'CAREER_INFO';

const SELECT_CLASS =
  'w-full min-h-[40px] rounded-xl bg-black/35 border border-white/12 px-3 text-xs font-semibold text-white outline-none transition-colors hover:border-white/25 focus:border-[#f2cb38] cursor-pointer';

function parseHexRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const num = Number.parseInt(full, 16);
  if (Number.isNaN(num)) return [217, 154, 16];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function relativeLuminance([r, g, b]: [number, number, number]): number {
  const toLin = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * toLin(r) + 0.7152 * toLin(g) + 0.0722 * toLin(b);
}

function mixHex(hexA: string, hexB: string, ratioB: number): string {
  const [r1, g1, b1] = parseHexRgb(hexA);
  const [r2, g2, b2] = parseHexRgb(hexB);
  const mix = (a: number, b: number) =>
    Math.max(0, Math.min(255, Math.round(a * (1 - ratioB) + b * ratioB)));
  const toHex = (n: number) => n.toString(16).padStart(2, '0');
  return `#${toHex(mix(r1, r2))}${toHex(mix(g1, g2))}${toHex(mix(b1, b2))}`;
}

/** Builds a rich club-themed header supporting dark ink on bright gold/white clubs & white ink on deep clubs */
function buildClubHeaderTheme(primary: string, secondary: string) {
  const lumP = relativeLuminance(parseHexRgb(primary));
  const lumS = relativeLuminance(parseHexRgb(secondary));
  const isBrightGoldOrWhite = lumP > 0.44;
  if (isBrightGoldOrWhite) {
    const top = mixHex(primary, '#d97706', lumP > 0.78 ? 0.45 : 0.14);
    const bottom = mixHex(primary, '#92400e', lumP > 0.78 ? 0.58 : 0.28);
    return {
      top,
      bottom,
      accent: secondary !== '#FFFFFF' && lumS < 0.5 ? secondary : '#f2cb38',
      darkText: true,
    };
  }
  const darken = lumP > 0.28 ? 0.42 : 0.18;
  return {
    top: mixHex(primary, '#090a0f', darken),
    bottom: mixHex(primary, '#05060a', Math.min(0.75, darken + 0.22)),
    accent: lumP > 0.16 ? primary : '#f2cb38',
    darkText: false,
  };
}

const CLUB_COMPETITIONS = COMPETITIONS.filter((c) => c.id !== 'selecoes');

export function StarCareerHub({
  star,
  timeOfDay,
  weather,
  stadiumStyle,
  grassHeight,
  onChangeTimeOfDay,
  onChangeWeather,
  onChangeStadiumStyle,
  onChangeGrassHeight,
  onUpdateStar,
  onPlayMatch,
  onBack,
}: StarCareerHubProps) {
  const [activeTab, setActiveTab] = useState<StarTab>('HOME');
  const [systemSubTab, setSystemSubTab] = useState<SystemSubTab>('EDIT_PLAYER');
  const [headlineIndex, setHeadlineIndex] = useState(0);

  const isNational = star.leagueId === 'selecoes';
  const [lastClubLeague, setLastClubLeague] = useState<CompetitionId>(() =>
    star.leagueId === 'selecoes' ? 'brasileiro' : star.leagueId
  );

  const comp = getCompetitionById(star.leagueId);
  const leagueTeams = useMemo(() => getTeamsForCompetition(star.leagueId), [star.leagueId]);
  const myTeam = getTeamById(star.teamId);
  const kitVariant: KitVariant = star.kitVariant ?? 'HOME';
  const previewKit = useMemo(() => applyKitVariant(myTeam, kitVariant), [myTeam, kitVariant]);

  const ethnicityOpt = getStarEthnicityOption(star.ethnicity);
  const skinColor = star.skinColor ?? ethnicityOpt.skinColor;
  const hairStyle = star.hairStyle ?? 0;
  const hairColor = star.hairColor ?? STAR_HAIR_COLOR_OPTIONS[0].hex;
  const beardStyle: StarBeardStyle = star.beardStyle ?? 'NONE';
  const jerseyStyle: StarJerseyStyle = star.jerseyStyle ?? 'SHORT';
  const activeBoot = getStarBootOption(star.bootColor);
  const activeHairLabel =
    STAR_HAIR_STYLE_OPTIONS.find((h) => h.id === hairStyle)?.label ?? STAR_HAIR_STYLE_OPTIONS[0].label;
  const activeHairColorLabel =
    STAR_HAIR_COLOR_OPTIONS.find((c) => c.hex.toLowerCase() === hairColor.toLowerCase())?.label ??
    'Personalizado';

  const spentPoints = star.speedBonus + star.shotBonus + star.staminaBonus;
  const availablePoints = Math.max(0, star.level - 1 - spentPoints);
  const xpForNext = 120;
  const xpPct = Math.min(100, Math.round((star.xp / xpForNext) * 100));

  const headerTheme = useMemo(
    () => buildClubHeaderTheme(myTeam.primary, myTeam.secondary),
    [myTeam.primary, myTeam.secondary]
  );

  // Ranked standings preview built from the league teams + player impact
  const leagueStandings = useMemo(() => {
    return [...leagueTeams]
      .map((team) => {
        const isMine = team.id === myTeam.id;
        const momentum = isMine
          ? Math.round(team.rating * 1.1 + star.goals * 0.8 + star.matches * 1.4)
          : Math.round(team.rating * 1.12);
        return {
          team,
          pts: Math.max(0, Math.round((momentum - 70) * 1.35 + (isMine ? star.matches * 2 : 6))),
        };
      })
      .sort((a, b) => b.pts - a.pts || b.team.rating - a.team.rating);
  }, [leagueTeams, myTeam.id, star.goals, star.matches]);

  const myLeagueRank = Math.max(
    1,
    leagueStandings.findIndex((r) => r.team.id === myTeam.id) + 1
  );

  // Next 4 upcoming fixtures for the bottom strip
  const upcomingMatches = useMemo(() => {
    const rivals = leagueTeams.filter((t) => t.id !== myTeam.id);
    const kickoffs = ['16:00', '14:00', '13:00', '19:30'];
    const result: Array<{
      index: number;
      home: TeamKit;
      away: TeamKit;
      kickoff: string;
    }> = [];
    if (rivals.length === 0) return result;
    for (let i = 0; i < 4; i++) {
      const opp = rivals[(star.matches + i * 2) % rivals.length];
      const isHome = (star.matches + i) % 2 === 0;
      result.push({
        index: i,
        home: isHome ? myTeam : opp,
        away: isHome ? opp : myTeam,
        kickoff: kickoffs[i % kickoffs.length],
      });
    }
    return result;
  }, [leagueTeams, myTeam, star.matches]);

  const nextOpponent = upcomingMatches[0]
    ? upcomingMatches[0].home.id === myTeam.id
      ? upcomingMatches[0].away
      : upcomingMatches[0].home
    : leagueTeams[0];

  const followersCount = useMemo(() => {
    const total =
      myTeam.rating * 9650 +
      star.overall * 1850 +
      star.goals * 14200 +
      star.assists * 9100 +
      star.matches * 11800 +
      62432;
    return total.toLocaleString('pt-BR');
  }, [myTeam.rating, star.overall, star.goals, star.assists, star.matches]);

  const headlines = useMemo(() => {
    const starDisplayName = `#${star.number} ${star.name || 'Craque'}`;
    return [
      {
        kicker: `Rumo ao Estrelato · ${comp.name}`,
        title: `${starDisplayName} assume papel central no ataque do ${myTeam.shortName}.`,
        body: `Com GER ${star.overall} atuando como ${STAR_POSITION_LABELS[star.position]}, o camisa ${star.number} soma ${star.goals} gols e ${star.assists} assistências em ${star.matches} partidas pelo clube.`,
      },
      {
        kicker: 'Seguinte na Temporada',
        title: `${myTeam.name} enfrenta ${nextOpponent?.name ?? 'o rival'} pela próxima rodada.`,
        body: `Torcida animada para acompanhar ${starDisplayName} com a câmera exclusiva em 3ª pessoa no estádio de ${myTeam.city}.`,
      },
      {
        kicker: 'Evolução do Jogador',
        title:
          availablePoints > 0
            ? `${availablePoints} ${availablePoints === 1 ? 'ponto disponível' : 'pontos disponíveis'} para evoluir!`
            : `Nível ${star.level} · Nota média ${star.avgRating.toFixed(1)}`,
        body:
          availablePoints > 0
            ? 'Abra Gestão da Equipa para distribuir seus pontos em Velocidade, Finalização ou Fôlego.'
            : `Continue acumulando XP em campo (${star.xp}/${xpForNext}) para desbloquear o Nível ${star.level + 1}.`,
      },
    ];
  }, [star, comp.name, myTeam, nextOpponent, availablePoints]);

  const currentHeadline = headlines[headlineIndex % headlines.length];

  const upgradeStat = (key: 'speedBonus' | 'shotBonus' | 'staminaBonus') => {
    if (availablePoints <= 0) return;
    const current = star[key];
    if (current >= 10) return;
    sound.playConfirm();
    onUpdateStar({
      ...star,
      [key]: current + 1,
      overall: Math.min(99, star.overall + 1),
    });
  };

  const switchTab = (tab: StarTab) => {
    if (tab !== activeTab) {
      sound.playTap();
      setActiveTab(tab);
    }
  };

  const openEditorInSystem = () => {
    sound.playTap();
    setSystemSubTab('EDIT_PLAYER');
    setActiveTab('SYSTEM');
  };

  const leftNavItems: Array<{ id: StarTab; label: string }> = [
    { id: 'HOME', label: 'Avançar Calendário' },
    { id: 'SQUAD', label: 'Gestão do Craque' },
    { id: 'STADIUM', label: 'Estádio e Clima' },
  ];

  const rightNavItems: Array<{ id: StarTab; label: string }> = [
    { id: 'TABLE', label: 'Classificação' },
    { id: 'SYSTEM', label: 'Sistema' },
  ];

  const navTextBase = headerTheme.darkText
    ? 'text-[#181207]/80 hover:text-[#110c04] hover:bg-black/10'
    : 'text-white/80 hover:text-white hover:bg-white/10';
  const navTextActive = headerTheme.darkText
    ? 'text-[#110c04] bg-black/14 font-bold'
    : 'text-white bg-white/16 font-bold';
  const activeBarClass = headerTheme.darkText ? 'bg-[#14151a]' : 'bg-[#f2cb38]';

  return (
    <div className="animate-menu-enter relative h-full w-full overflow-hidden bg-[#121317] text-stone-100 flex flex-col select-none">
      {/* ==================== TOP PES CLUB HEADER BAR ==================== */}
      <header
        className="relative z-20 shrink-0 border-b border-black/45 shadow-[0_6px_22px_rgba(0,0,0,0.45)] pt-safe"
        style={{
          background: `linear-gradient(180deg, ${headerTheme.top} 0%, ${headerTheme.bottom} 100%)`,
        }}
      >
        <div className="max-w-7xl mx-auto px-2.5 sm:px-5 h-12 sm:h-14 flex items-center justify-between gap-2">
          {/* Left Side */}
          <div className="flex items-center gap-1 sm:gap-2 min-w-0 flex-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <button
              type="button"
              onClick={onBack}
              className={`min-h-[34px] px-2.5 rounded-lg text-[11px] sm:text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer ${
                headerTheme.darkText
                  ? 'bg-black/18 hover:bg-black/28 text-[#14151a]'
                  : 'bg-black/28 hover:bg-black/45 text-white'
              }`}
              aria-label="Voltar ao menu principal"
            >
              <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">Menu</span>
            </button>

            <nav className="flex items-center gap-0.5 sm:gap-1" aria-label="Navegação do Estrelato">
              {leftNavItems.map((item) => {
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => switchTab(item.id)}
                    aria-current={active ? 'page' : undefined}
                    className={`relative min-h-[36px] px-2.5 sm:px-3.5 rounded-lg text-[11px] sm:text-xs whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center gap-1.5 ${
                      active ? navTextActive : `${navTextBase} font-semibold`
                    }`}
                  >
                    <span>{item.label}</span>
                    {item.id === 'SQUAD' && availablePoints > 0 && (
                      <span className="text-[10px] font-extrabold text-[#14e0aa]">
                        +{availablePoints}
                      </span>
                    )}
                    {active && (
                      <span
                        aria-hidden="true"
                        className={`absolute inset-x-2.5 bottom-0.5 h-0.5 rounded-full ${activeBarClass}`}
                      />
                    )}
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Center Anchor: Overlapping Club Crest */}
          <div className="relative z-30 shrink-0 flex items-center justify-center px-1 sm:px-3">
            <div className="translate-y-1.5 flex items-center justify-center rounded-full bg-[#121317]/95 border-2 border-white/30 p-1.5 shadow-[0_8px_20px_rgba(0,0,0,0.68)]">
              <TeamCrest kit={myTeam} size={38} />
            </div>
          </div>

          {/* Right Side */}
          <div className="flex items-center justify-end gap-0.5 sm:gap-1 min-w-0 flex-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {rightNavItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => switchTab(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`relative min-h-[36px] px-2.5 sm:px-3.5 rounded-lg text-[11px] sm:text-xs whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center gap-1.5 ${
                    active ? navTextActive : `${navTextBase} font-semibold`
                  }`}
                >
                  <span>{item.label}</span>
                  {active && (
                    <span
                      aria-hidden="true"
                      className={`absolute inset-x-2.5 bottom-0.5 h-0.5 rounded-full ${activeBarClass}`}
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {/* ==================== MAIN DASHBOARD WORKSPACE ==================== */}
      <main className="relative z-10 flex-1 min-h-0 overflow-y-auto lg:overflow-hidden">
        {activeTab === 'HOME' && (
          <div className="max-w-7xl mx-auto min-h-full lg:h-full flex flex-col divide-y divide-white/[0.08]">
            {/* UPPER ROW: Left Agent Brief + Center Star Spotlight + Right Classificação */}
            <div className="grid grid-cols-1 sm:grid-cols-12 sm:min-h-0 sm:flex-1 divide-y sm:divide-y-0 sm:divide-x divide-white/[0.08]">
              {/* Left & Center Spotlight Area (8 cols on horizontal screens) */}
              <section className="sm:col-span-8 grid grid-cols-1 md:grid-cols-12 min-h-[205px] sm:min-h-[225px] overflow-hidden bg-[#18191f]">
                {/* Left Manager / Agent Card ("Onda de seguidores!") */}
                <div className="hidden md:flex md:col-span-4 flex-col justify-between p-3.5 border-r border-white/[0.07] bg-gradient-to-b from-[#292724] via-[#1c1b1d] to-[#131419] relative overflow-hidden">
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -top-10 -right-10 w-36 h-36 rounded-full opacity-25 blur-2xl"
                    style={{ backgroundColor: myTeam.primary }}
                  />

                  <div className="relative flex items-center gap-2">
                    <TeamCrest kit={myTeam} size={28} />
                    <div className="min-w-0">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-stone-400 truncate">
                        {comp.name}
                      </div>
                      <div className="font-display text-base font-extrabold text-white truncate leading-tight">
                        {myTeam.name}
                      </div>
                    </div>
                  </div>

                  {/* Stylized Agent / Press Silhouette */}
                  <div className="relative my-auto flex items-center justify-center py-1">
                    <svg
                      viewBox="0 0 120 96"
                      className="w-24 h-20 text-stone-200/80 drop-shadow-[0_6px_14px_rgba(0,0,0,0.65)]"
                      fill="none"
                      aria-hidden="true"
                    >
                      <circle cx="60" cy="28" r="15" fill="currentColor" opacity="0.92" />
                      <path
                        d="M28 86c0-18 14-29 32-29s32 11 32 29"
                        fill="#f8fafc"
                        opacity="0.92"
                      />
                      <path d="M56 57h8l-2 23h-4l-2-23z" fill={myTeam.primary} opacity="0.95" />
                    </svg>
                  </div>

                  <div className="relative space-y-1 border-t border-white/10 pt-2">
                    <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-[#f2cb38]">
                      <span>Onda de seguidores!</span>
                      <span className="text-stone-300 tabular-nums">Nv. {star.level}</span>
                    </div>
                    <p className="text-[11px] font-medium text-stone-300 leading-snug line-clamp-2">
                      #{star.number} {star.name || 'Craque'} impulsiona a torcida do {myTeam.shortName}.
                    </p>
                  </div>
                </div>

                {/* Center Star Spotlight Card */}
                <div className="md:col-span-8 relative flex flex-col justify-between p-3.5 sm:p-5 overflow-hidden bg-[#1b1d25]">
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 opacity-[0.16]"
                    style={{
                      backgroundImage: `radial-gradient(circle at 68% 32%, ${myTeam.primary}66 0%, transparent 58%)`,
                    }}
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 opacity-[0.08] grid grid-cols-4 gap-2.5 p-3 -rotate-2 scale-105 text-center"
                  >
                    {Array.from({ length: 12 }).map((_, i) => (
                      <div
                        key={i}
                        className="flex items-center justify-center font-display text-xs sm:text-sm font-extrabold tracking-widest text-white uppercase border border-white/15 rounded"
                      >
                        {i % 2 === 0 ? myTeam.shortName : `#${star.number}`}
                      </div>
                    ))}
                  </div>
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#101116] via-[#14151b]/65 to-transparent"
                  />

                  {/* Top Tag + Carousel Arrows */}
                  <div className="relative z-10 flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#f2cb38]">
                      <Sparkles className="w-3.5 h-3.5 shrink-0" />
                      <span>{currentHeadline.kicker}</span>
                    </span>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          sound.playTap();
                          setHeadlineIndex((i) => (i - 1 + headlines.length) % headlines.length);
                        }}
                        aria-label="Destaque anterior"
                        className="min-h-[30px] min-w-[30px] flex items-center justify-center rounded-lg bg-black/35 hover:bg-white/15 text-stone-200 cursor-pointer"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          sound.playTap();
                          setHeadlineIndex((i) => (i + 1) % headlines.length);
                        }}
                        aria-label="Próximo destaque"
                        className="min-h-[30px] min-w-[30px] flex items-center justify-center rounded-lg bg-black/35 hover:bg-white/15 text-stone-200 cursor-pointer"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Center Player Jersey Bust + Wall Crest (mirroring player photo + crest on right!) */}
                  <div className="relative z-10 my-auto py-2 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3.5 min-w-0">
                      {/* Stylized Star Player Bust wearing current club kit & number */}
                      <div className="shrink-0 relative flex items-center justify-center rounded-2xl bg-black/40 border border-white/15 px-3 py-2 shadow-[0_6px_18px_rgba(0,0,0,0.45)]">
                        <svg viewBox="0 0 64 64" className="w-12 h-12 sm:w-14 sm:h-14" aria-hidden="true">
                          <circle cx="32" cy="17" r="9.5" fill={skinColor} />
                          <path
                            d="M23 15c1-6 6-9 9-9s8 3 9 9c-2-3-5-4-9-4s-7 1-9 4z"
                            fill={hairColor}
                          />
                          <path
                            d="M11 60c2-15 9-24 21-24s19 9 21 24H11z"
                            fill={previewKit.primary}
                            stroke={previewKit.secondary}
                            strokeWidth="2"
                          />
                          <text
                            x="32"
                            y="55"
                            textAnchor="middle"
                            fill={previewKit.numberColor}
                            className="font-display text-[13px] font-extrabold"
                          >
                            {star.number}
                          </text>
                        </svg>
                      </div>

                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-display text-xl sm:text-2xl font-extrabold text-white truncate">
                            {star.name || 'Craque'}
                          </span>
                          <span className="rounded bg-[#f2cb38] px-1.5 py-0.5 text-[11px] font-extrabold text-[#14151a] tabular-nums">
                            GER {star.overall}
                          </span>
                        </div>
                        <div className="text-xs text-stone-300 truncate">
                          {STAR_POSITION_LABELS[star.position]} · {myTeam.name}
                        </div>
                      </div>
                    </div>

                    <div className="hidden xs:flex shrink-0 items-center justify-center rounded-full bg-black/35 border border-white/15 p-2 shadow-lg">
                      <TeamCrest kit={myTeam} size={42} />
                    </div>
                  </div>

                  {/* Headline + Dots + Enter Match CTA */}
                  <div className="relative z-10 space-y-1.5">
                    <h2 className="font-display text-lg sm:text-2xl font-bold text-white leading-tight drop-shadow-[0_2px_6px_rgba(0,0,0,0.75)]">
                      {currentHeadline.title}
                    </h2>
                    <p className="text-[11px] sm:text-xs text-stone-300/95 leading-snug line-clamp-2 max-w-2xl">
                      {currentHeadline.body}
                    </p>

                    <div className="pt-1 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-1.5" role="tablist" aria-label="Destaques da carreira">
                        {headlines.map((_, idx) => {
                          const active = headlineIndex % headlines.length === idx;
                          return (
                            <button
                              key={idx}
                              type="button"
                              aria-label={`Destaque ${idx + 1}`}
                              aria-selected={active}
                              onClick={() => {
                                sound.playTap();
                                setHeadlineIndex(idx);
                              }}
                              className={`h-1.5 rounded-full transition-all cursor-pointer ${
                                active ? 'w-5 bg-white' : 'w-1.5 bg-white/35 hover:bg-white/60'
                              }`}
                            />
                          );
                        })}
                      </div>

                      <button
                        type="button"
                        onClick={onPlayMatch}
                        className="btn-shine min-h-[36px] sm:min-h-[38px] px-3.5 sm:px-4 rounded-lg bg-[#f2cb38] hover:bg-[#ffd64a] text-[#14151a] font-display text-sm sm:text-lg font-extrabold tracking-wide inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer shadow-[0_4px_14px_rgba(242,203,56,0.28)]"
                      >
                        <Play className="w-3.5 h-3.5 sm:w-4 sm:h-4 fill-current shrink-0" />
                        <span>Entrar em Campo</span>
                      </button>
                    </div>
                  </div>
                </div>
              </section>

              {/* Right Column: Live Classificação */}
              <section className="sm:col-span-4 flex flex-col min-h-[175px] sm:min-h-0 bg-[#15161b] overflow-hidden">
                <div className="shrink-0 flex items-center justify-between px-3.5 py-2 border-b border-white/[0.08] bg-[#191b22]">
                  <span className="text-xs font-semibold text-stone-300 tracking-wide">
                    Classificação
                  </span>
                  <button
                    type="button"
                    onClick={() => switchTab('TABLE')}
                    className="text-[11px] font-semibold text-[#f2cb38] hover:text-white cursor-pointer"
                  >
                    Ver completa
                  </button>
                </div>

                <div className="flex-1 min-h-0 overflow-y-auto divide-y divide-white/[0.05] px-2 py-1 [scrollbar-width:thin] [scrollbar-color:rgba(255,255,255,0.2)_transparent]">
                  {leagueStandings.map((row, idx) => {
                    const isMine = row.team.id === myTeam.id;
                    return (
                      <div
                        key={row.team.id}
                        className={`flex items-center justify-between gap-2 px-2 py-1.5 rounded text-xs tabular-nums ${
                          isMine
                            ? 'bg-white/[0.11] text-white font-bold'
                            : 'text-stone-300/90 hover:bg-white/[0.04]'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={`w-4 text-[11px] text-right shrink-0 ${
                              idx === 0
                                ? 'text-[#f2cb38] font-bold'
                                : isMine
                                  ? 'text-white'
                                  : 'text-stone-500'
                            }`}
                          >
                            {idx + 1}
                          </span>
                          <TeamCrest kit={row.team} size={18} />
                          <span className="uppercase tracking-wide truncate text-[11px] sm:text-xs">
                            {row.team.name}
                          </span>
                        </div>
                        <span
                          className={`font-bold shrink-0 ${
                            isMine ? 'text-[#f2cb38]' : 'text-stone-200'
                          }`}
                        >
                          {row.pts}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </section>
            </div>

            {/* LOWER ROW: "Seguinte" Upcoming Fixtures Strip + "Seguidores" & Quick Editor Access */}
            <div className="grid grid-cols-1 sm:grid-cols-12 shrink-0 divide-y sm:divide-y-0 sm:divide-x divide-white/[0.08] bg-[#14151a]">
              {/* Próximos Jogos (8 cols) */}
              <section className="sm:col-span-8 flex flex-col">
                <div className="flex items-center justify-between px-3.5 py-1.5 border-b border-white/[0.06] bg-[#181920]">
                  <span className="text-xs font-semibold text-stone-300">Agenda de Partidas</span>
                  <button
                    type="button"
                    onClick={() => switchTab('SQUAD')}
                    className="text-[11px] font-semibold text-stone-400 hover:text-white cursor-pointer"
                  >
                    Câmera em 3ª pessoa · {comp.name}
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 divide-x divide-white/[0.06]">
                  {upcomingMatches.map((fx, i) => {
                    const isNext = i === 0;
                    return (
                      <button
                        key={fx.index}
                        type="button"
                        onClick={() => {
                          if (isNext) onPlayMatch();
                          else switchTab('SQUAD');
                        }}
                        className={`flex flex-col items-center justify-between gap-1 px-2 py-2 text-center cursor-pointer transition-colors ${
                          isNext
                            ? 'bg-white/[0.06] hover:bg-white/[0.11]'
                            : 'hover:bg-white/[0.04]'
                        }`}
                      >
                        <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider">
                          <Trophy
                            className={`w-3 h-3 shrink-0 ${
                              isNext ? 'text-[#f2cb38]' : 'text-stone-500'
                            }`}
                          />
                          <span className={isNext ? 'text-[#f2cb38]' : 'text-stone-400'}>
                            {isNext ? 'Seguinte' : `Jogo ${star.matches + i + 1}`}
                          </span>
                        </div>

                        <div className="flex items-center justify-center gap-2 py-0.5">
                          <TeamCrest kit={fx.home} size={24} />
                          <span className="font-display text-base font-extrabold text-white tabular-nums">
                            {fx.kickoff}
                          </span>
                          <TeamCrest kit={fx.away} size={24} />
                        </div>

                        <div className="w-full text-[10px] text-stone-400 leading-tight">
                          <div className="truncate font-medium text-stone-300">
                            {fx.home.shortName} × {fx.away.shortName}
                          </div>
                          <div className="truncate text-stone-500">
                            Estádio · {fx.home.city}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Right Column: Seguidores + Editar Boneco Shortcut (4 cols) */}
              <section className="sm:col-span-4 grid grid-cols-2 sm:grid-cols-1 divide-x sm:divide-x-0 sm:divide-y divide-white/[0.08]">
                <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <span className="block text-[10px] font-semibold uppercase tracking-wider text-stone-400">
                      Seguidores
                    </span>
                    <div className="mt-0.5 flex items-center gap-2">
                      <TeamCrest kit={myTeam} size={24} />
                      <div className="min-w-0">
                        <div className="text-[10px] font-bold text-stone-400 uppercase truncate">
                          #{myTeam.shortName}
                        </div>
                        <div className="font-display text-xl font-extrabold text-white leading-none tabular-nums">
                          {followersCount}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <span className="block text-[10px] font-semibold uppercase tracking-wider text-stone-400">
                      Nota Média
                    </span>
                    <div className="font-display text-xl font-extrabold text-[#f2cb38] leading-tight tabular-nums">
                      {star.avgRating.toFixed(1)}
                    </div>
                  </div>
                </div>

                <div className="px-3.5 py-2 flex items-center justify-between gap-2 bg-[#16171d]">
                  <div className="flex items-center gap-2 min-w-0 text-[11px] text-stone-300 tabular-nums">
                    <span className="rounded bg-white/[0.08] px-2 py-0.5 font-bold text-white shrink-0">
                      {star.goals}G · {star.assists}A
                    </span>
                    <span className="truncate">
                      {star.xp}/{xpForNext} XP
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={openEditorInSystem}
                    className="min-h-[30px] px-2.5 rounded-lg border border-white/15 bg-white/[0.06] hover:bg-white/[0.14] text-[11px] font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Editar Boneco
                  </button>
                </div>
              </section>
            </div>
          </div>
        )}

        {/* ==================== SQUAD / PLAYER ATTRIBUTES & CLUB PICKER ==================== */}
        {activeTab === 'SQUAD' && (
          <div className="max-w-6xl mx-auto p-3 sm:p-5 h-full overflow-y-auto grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
            {/* Left: Stats, XP & Evolution Points */}
            <section className="md:col-span-6 rounded-xl border border-white/10 bg-[#181a22] p-4 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-bold text-white">
                  <Trophy className="w-4 h-4 text-[#f2cb38]" />
                  <span>Carreira & Atributos</span>
                </div>
                <span className="text-xs text-stone-400 tabular-nums">
                  Nível {star.level} · {star.xp}/{xpForNext} XP
                </span>
              </div>

              <div className="grid grid-cols-4 gap-2 tabular-nums">
                <StatTile label="Jogos" value={star.matches} />
                <StatTile label="Gols" value={star.goals} accent />
                <StatTile label="Assists" value={star.assists} />
                <StatTile label="Nota" value={star.avgRating.toFixed(1)} accent />
              </div>

              <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                <div
                  style={{ width: `${xpPct}%` }}
                  className="h-full bg-[#f2cb38] transition-all duration-300"
                />
              </div>

              <div className="border-t border-white/10 pt-3.5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-white">Evolução Técnica</span>
                  <span
                    className={`text-xs font-semibold tabular-nums ${
                      availablePoints > 0 ? 'text-[#14e0aa]' : 'text-stone-400'
                    }`}
                  >
                    {availablePoints} {availablePoints === 1 ? 'ponto livre' : 'pontos livres'}
                  </span>
                </div>
                <UpgradeRow
                  label="Velocidade"
                  level={star.speedBonus}
                  canUpgrade={availablePoints > 0 && star.speedBonus < 10}
                  onUpgrade={() => upgradeStat('speedBonus')}
                />
                <UpgradeRow
                  label="Finalização"
                  level={star.shotBonus}
                  canUpgrade={availablePoints > 0 && star.shotBonus < 10}
                  onUpgrade={() => upgradeStat('shotBonus')}
                />
                <UpgradeRow
                  label="Fôlego"
                  level={star.staminaBonus}
                  canUpgrade={availablePoints > 0 && star.staminaBonus < 10}
                  onUpgrade={() => upgradeStat('staminaBonus')}
                />
              </div>
            </section>

            {/* Right: League & Club Transfer Picker */}
            <section className="md:col-span-6 rounded-xl border border-white/10 bg-[#181a22] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-bold text-white">
                  <Users className="w-4 h-4 text-[#14e0aa]" />
                  <span>Clube / Seleção</span>
                </div>
                <span className="text-xs font-semibold text-[#f2cb38]">{myTeam.name}</span>
              </div>

              <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-black/30">
                <button
                  type="button"
                  onClick={() => {
                    sound.playTap();
                    if (isNational) {
                      const teams = getTeamsForCompetition(lastClubLeague);
                      onUpdateStar({
                        ...star,
                        leagueId: lastClubLeague,
                        teamId: teams[0]?.id ?? star.teamId,
                      });
                    }
                  }}
                  aria-pressed={!isNational}
                  className={`min-h-[36px] rounded-lg text-xs font-semibold cursor-pointer ${
                    !isNational ? 'bg-white text-[#14151a]' : 'text-stone-300 hover:text-white'
                  }`}
                >
                  Clubes
                </button>
                <button
                  type="button"
                  onClick={() => {
                    sound.playTap();
                    if (!isNational) {
                      setLastClubLeague(star.leagueId);
                      const teams = getTeamsForCompetition('selecoes');
                      onUpdateStar({
                        ...star,
                        leagueId: 'selecoes',
                        teamId: teams[0]?.id ?? star.teamId,
                      });
                    }
                  }}
                  aria-pressed={isNational}
                  className={`min-h-[36px] rounded-lg text-xs font-semibold cursor-pointer ${
                    isNational ? 'bg-[#f2cb38] text-[#14151a]' : 'text-stone-300 hover:text-white'
                  }`}
                >
                  Seleções
                </button>
              </div>

              {!isNational && (
                <select
                  value={star.leagueId}
                  onChange={(e) => {
                    sound.playTap();
                    const nextLeague = e.target.value as CompetitionId;
                    setLastClubLeague(nextLeague);
                    const teams = getTeamsForCompetition(nextLeague);
                    onUpdateStar({
                      ...star,
                      leagueId: nextLeague,
                      teamId: teams[0]?.id ?? star.teamId,
                    });
                  }}
                  className={SELECT_CLASS}
                >
                  {CLUB_COMPETITIONS.map((c) => (
                    <option key={c.id} value={c.id} className="bg-[#181a22]">
                      {c.name}
                    </option>
                  ))}
                </select>
              )}

              <div className="max-h-[250px] overflow-y-auto grid grid-cols-2 gap-2 pr-1">
                {leagueTeams.map((t) => {
                  const selected = t.id === star.teamId;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        sound.playTap();
                        onUpdateStar({ ...star, teamId: t.id });
                      }}
                      className={`min-h-[46px] flex items-center gap-2 rounded-xl px-2.5 py-1.5 text-left cursor-pointer ${
                        selected
                          ? 'bg-[#f2cb38]/18 ring-2 ring-[#f2cb38] text-white'
                          : 'bg-black/28 text-stone-200 hover:bg-white/[0.08]'
                      }`}
                    >
                      <TeamCrest kit={t} size={22} />
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-bold truncate">{t.shortName}</div>
                        <div className="text-[10px] text-stone-400 truncate">{t.name}</div>
                      </div>
                      <span className="text-[11px] font-bold text-[#f2cb38] tabular-nums">
                        {t.rating}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          </div>
        )}

        {/* ==================== STADIUM / KIT / WEATHER ==================== */}
        {activeTab === 'STADIUM' && (
          <div className="max-w-5xl mx-auto p-3 sm:p-5 h-full overflow-y-auto grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
            <section className="md:col-span-5 rounded-xl border border-white/10 bg-[#181a22] p-4 space-y-4">
              <div className="flex items-center gap-2 text-sm font-bold text-white">
                <Shirt className="w-4 h-4 text-[#f2cb38]" />
                <span>Uniforme em Campo</span>
              </div>
              <KitSelector
                team={myTeam}
                value={kitVariant}
                onChange={(next) => {
                  sound.playToggle();
                  onUpdateStar({ ...star, kitVariant: next });
                }}
                label="Uniforme"
                number={star.number}
                accent="GOLD"
              />
            </section>

            <section className="md:col-span-7 rounded-xl border border-white/10 bg-[#181a22] p-4 space-y-4">
              <div className="flex items-center gap-2 text-sm font-bold text-white">
                <Clock className="w-4 h-4 text-[#14e0aa]" />
                <span>Estádio & Condições Climáticas</span>
              </div>
              <StadiumPicker value={stadiumStyle} onChange={onChangeStadiumStyle} />
              <AtmospherePicker
                timeOfDay={timeOfDay}
                weather={weather}
                onChangeTimeOfDay={onChangeTimeOfDay}
                onChangeWeather={onChangeWeather}
                compact
              />
              <GrassHeightPicker value={grassHeight} onChange={onChangeGrassHeight} />
              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  onClick={onPlayMatch}
                  className="btn-shine min-h-[42px] px-5 rounded-lg bg-[#f2cb38] text-[#14151a] font-display text-lg font-extrabold inline-flex items-center gap-2 cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>Entrar em Campo</span>
                </button>
              </div>
            </section>
          </div>
        )}

        {/* ==================== LEAGUE TABLE ==================== */}
        {activeTab === 'TABLE' && (
          <div className="max-w-5xl mx-auto p-3 sm:p-5 h-full flex flex-col">
            <div className="flex items-center justify-between gap-3 mb-3 shrink-0">
              <div>
                <h2 className="font-display text-2xl font-bold text-white">
                  Classificação · {comp.name}
                </h2>
                <p className="text-xs text-stone-400 tabular-nums">
                  {myTeam.name} em {myLeagueRank}º lugar · GER do Craque {star.overall}
                </p>
              </div>
              <button
                type="button"
                onClick={onPlayMatch}
                className="btn-shine min-h-[40px] px-4 rounded-lg bg-[#f2cb38] text-[#14151a] font-display text-base font-extrabold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Entrar em Campo</span>
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto rounded-xl border border-white/10 bg-[#17181f]">
              <table className="w-full text-xs sm:text-sm tabular-nums">
                <thead className="sticky top-0 bg-[#1e2029] text-stone-400 border-b border-white/10">
                  <tr>
                    <th className="py-2.5 px-2.5 text-left font-semibold w-10">#</th>
                    <th className="py-2.5 px-2.5 text-left font-semibold">Clube</th>
                    <th className="py-2.5 px-2 text-center font-bold text-white">PTS</th>
                    <th className="py-2.5 px-2 text-right font-medium">Força</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {leagueStandings.map((row, idx) => {
                    const isMine = row.team.id === myTeam.id;
                    return (
                      <tr
                        key={row.team.id}
                        className={
                          isMine
                            ? 'bg-[#f2cb38]/14 text-white font-semibold'
                            : 'text-stone-200 hover:bg-white/[0.03]'
                        }
                      >
                        <td className="py-2 px-2.5 text-stone-400">{idx + 1}</td>
                        <td className="py-2 px-2.5">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <TeamCrest kit={row.team} size={22} />
                            <span className="truncate">{row.team.name}</span>
                          </div>
                        </td>
                        <td className="py-2 px-2 text-center font-extrabold text-white">
                          {row.pts}
                        </td>
                        <td className="py-2 px-2.5 text-right text-[#f2cb38] font-bold">
                          {row.team.rating}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ==================== SISTEMA (DEDICATED "EDITAR BONECO" SUB-TAB + CAREER INFO) ==================== */}
        {activeTab === 'SYSTEM' && (
          <div className="max-w-6xl mx-auto p-3 sm:p-5 h-full flex flex-col gap-3">
            {/* Sub-tab header bar inside Sistema */}
            <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#181a22] px-3 py-2">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    sound.playTap();
                    setSystemSubTab('EDIT_PLAYER');
                  }}
                  aria-pressed={systemSubTab === 'EDIT_PLAYER'}
                  className={`min-h-[36px] px-3.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                    systemSubTab === 'EDIT_PLAYER'
                      ? 'bg-[#f2cb38] text-[#14151a]'
                      : 'bg-black/30 text-stone-300 hover:text-white hover:bg-white/[0.08]'
                  }`}
                >
                  <User className="w-3.5 h-3.5 shrink-0" />
                  <span>Editar Boneco</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    sound.playTap();
                    setSystemSubTab('CAREER_INFO');
                  }}
                  aria-pressed={systemSubTab === 'CAREER_INFO'}
                  className={`min-h-[36px] px-3.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                    systemSubTab === 'CAREER_INFO'
                      ? 'bg-[#f2cb38] text-[#14151a]'
                      : 'bg-black/30 text-stone-300 hover:text-white hover:bg-white/[0.08]'
                  }`}
                >
                  <Settings className="w-3.5 h-3.5 shrink-0" />
                  <span>Opções do Sistema</span>
                </button>
              </div>

              <span className="text-xs text-stone-400 hidden sm:inline">
                Alterações salvas automaticamente no seu craque
              </span>
            </div>

            {systemSubTab === 'EDIT_PLAYER' ? (
              <div className="flex-1 min-h-0 overflow-y-auto grid grid-cols-1 md:grid-cols-12 gap-4 items-start pr-0.5">
                {/* Left: Live 3D Player Preview + Identity Fields */}
                <section className="md:col-span-5 rounded-xl border border-white/10 bg-[#181a22] p-4 space-y-3.5">
                  <StarPlayerPreview3D
                    kit={previewKit}
                    name={star.name}
                    number={star.number}
                    skinColor={skinColor}
                    hairStyle={hairStyle}
                    hairColor={hairColor}
                    beardStyle={beardStyle}
                    jerseyStyle={jerseyStyle}
                    bootColor={activeBoot.color}
                  />

                  <div className="grid grid-cols-4 gap-2">
                    <label className="col-span-3 block min-w-0">
                      <span className="block text-xs font-medium text-stone-400 mb-1">
                        Nome na camisa
                      </span>
                      <input
                        type="text"
                        maxLength={14}
                        value={star.name}
                        onChange={(e) => onUpdateStar({ ...star, name: e.target.value })}
                        className="w-full min-h-[38px] rounded-xl bg-black/35 border border-white/12 px-3 text-sm font-semibold text-white outline-none focus:border-[#f2cb38]"
                      />
                    </label>
                    <label className="col-span-1 block min-w-0">
                      <span className="block text-xs font-medium text-stone-400 mb-1">Nº</span>
                      <input
                        type="number"
                        min={1}
                        max={99}
                        value={star.number}
                        onChange={(e) =>
                          onUpdateStar({
                            ...star,
                            number: Math.max(1, Math.min(99, Number(e.target.value) || 10)),
                          })
                        }
                        className="w-full min-h-[38px] rounded-xl bg-black/35 border border-white/12 px-2 text-sm font-bold text-center text-white outline-none focus:border-[#f2cb38] tabular-nums"
                      />
                    </label>
                  </div>

                  <label className="block">
                    <span className="block text-xs font-medium text-stone-400 mb-1">Posição</span>
                    <select
                      value={star.position}
                      onChange={(e) => {
                        sound.playTap();
                        onUpdateStar({ ...star, position: e.target.value as StarPosition });
                      }}
                      className={SELECT_CLASS}
                    >
                      {(Object.keys(STAR_POSITION_LABELS) as StarPosition[]).map((pos) => (
                        <option key={pos} value={pos} className="bg-[#181a22]">
                          {STAR_POSITION_LABELS[pos]}
                        </option>
                      ))}
                    </select>
                  </label>
                </section>

                {/* Right: Appearance Sliders & Swatches */}
                <section className="md:col-span-7 rounded-xl border border-white/10 bg-[#181a22] p-4 space-y-4">
                  {/* Etnia */}
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span className="text-xs font-medium text-stone-400">Etnia</span>
                      <span className="text-xs font-semibold text-[#f2cb38]">{ethnicityOpt.label}</span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                      {STAR_ETHNICITY_OPTIONS.map((eth) => {
                        const active = ethnicityOpt.id === eth.id;
                        return (
                          <button
                            key={eth.id}
                            type="button"
                            onClick={() => {
                              sound.playTap();
                              onUpdateStar({
                                ...star,
                                ethnicity: eth.id as StarEthnicity,
                                skinColor: eth.skinColor,
                              });
                            }}
                            aria-pressed={active}
                            className={`min-h-[38px] rounded-lg px-2.5 py-1 text-[11px] font-semibold inline-flex items-center gap-2 cursor-pointer ${
                              active
                                ? 'bg-[#f2cb38] text-[#14151a]'
                                : 'bg-black/30 text-stone-200 hover:bg-white/10'
                            }`}
                          >
                            <span
                              className="w-4 h-4 rounded-full border border-black/30 shrink-0"
                              style={{ backgroundColor: eth.skinColor }}
                            />
                            <span className="truncate">{eth.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Cabelo */}
                  <div className="border-t border-white/10 pt-3">
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span className="text-xs font-medium text-stone-400">Cabelo</span>
                      <span className="text-xs font-semibold text-[#f2cb38]">{activeHairLabel}</span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                      {STAR_HAIR_STYLE_OPTIONS.map((style) => {
                        const active = hairStyle === style.id;
                        return (
                          <button
                            key={style.id}
                            type="button"
                            onClick={() => {
                              sound.playTap();
                              onUpdateStar({ ...star, hairStyle: style.id });
                            }}
                            aria-pressed={active}
                            className={`min-h-[36px] rounded-lg px-2 py-1 text-[11px] font-semibold truncate cursor-pointer ${
                              active
                                ? 'bg-[#f2cb38] text-[#14151a]'
                                : 'bg-black/30 text-stone-200 hover:bg-white/10'
                            }`}
                          >
                            {style.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Cor do cabelo */}
                  <div className="border-t border-white/10 pt-3">
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span className="text-xs font-medium text-stone-400">Cor do cabelo</span>
                      <span className="text-xs font-semibold text-[#f2cb38]">
                        {activeHairColorLabel}
                      </span>
                    </div>
                    <div className="grid grid-cols-8 gap-1.5">
                      {STAR_HAIR_COLOR_OPTIONS.map((opt) => {
                        const active = hairColor.toLowerCase() === opt.hex.toLowerCase();
                        return (
                          <button
                            key={opt.hex}
                            type="button"
                            title={opt.label}
                            aria-label={`Cor do cabelo: ${opt.label}`}
                            aria-pressed={active}
                            onClick={() => {
                              sound.playToggle();
                              onUpdateStar({ ...star, hairColor: opt.hex });
                            }}
                            className={`min-h-[40px] rounded-xl flex items-center justify-center cursor-pointer ${
                              active
                                ? 'bg-[#f2cb38]/20 ring-2 ring-[#f2cb38]'
                                : 'bg-black/30 hover:bg-white/10'
                            }`}
                          >
                            <span
                              className="w-6 h-6 rounded-full border border-white/25 shrink-0"
                              style={{ backgroundColor: opt.hex }}
                            />
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Barba */}
                  <div className="border-t border-white/10 pt-3">
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span className="text-xs font-medium text-stone-400">Barba</span>
                      <span className="text-xs font-semibold text-[#f2cb38]">
                        {STAR_BEARD_STYLE_LABELS[beardStyle]}
                      </span>
                    </div>
                    <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
                      {(['NONE', 'STUBBLE', 'GOATEE', 'SHORT_BEARD', 'FULL_BEARD'] as StarBeardStyle[]).map(
                        (style) => {
                          const active = beardStyle === style;
                          return (
                            <button
                              key={style}
                              type="button"
                              onClick={() => {
                                sound.playTap();
                                onUpdateStar({ ...star, beardStyle: style });
                              }}
                              aria-pressed={active}
                              className={`min-h-[36px] rounded-lg px-2 py-1 text-[11px] font-semibold truncate cursor-pointer ${
                                active
                                  ? 'bg-[#f2cb38] text-[#14151a]'
                                  : 'bg-black/30 text-stone-200 hover:bg-white/10'
                              }`}
                            >
                              {STAR_BEARD_STYLE_LABELS[style]}
                            </button>
                          );
                        }
                      )}
                    </div>
                  </div>

                  {/* Estilo de camisa */}
                  <div className="border-t border-white/10 pt-3">
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span className="text-xs font-medium text-stone-400">Estilo de camisa</span>
                      <span className="text-xs font-semibold text-[#f2cb38]">
                        {STAR_JERSEY_STYLE_LABELS[jerseyStyle]}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                      {(['SHORT', 'LONG', 'UNDERSHIRT', 'TUCKED'] as StarJerseyStyle[]).map((style) => {
                        const active = jerseyStyle === style;
                        return (
                          <button
                            key={style}
                            type="button"
                            onClick={() => {
                              sound.playToggle();
                              onUpdateStar({ ...star, jerseyStyle: style });
                            }}
                            aria-pressed={active}
                            className={`min-h-[38px] rounded-xl px-2.5 text-xs font-semibold whitespace-nowrap cursor-pointer ${
                              active
                                ? 'bg-[#f2cb38] text-[#14151a]'
                                : 'bg-black/30 text-stone-200 hover:bg-white/10'
                            }`}
                          >
                            {STAR_JERSEY_STYLE_LABELS[style]}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Chuteira */}
                  <div className="border-t border-white/10 pt-3">
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span className="text-xs font-medium text-stone-400">Chuteira</span>
                      <span className="text-xs font-semibold text-[#f2cb38]">{activeBoot.label}</span>
                    </div>
                    <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5">
                      {STAR_BOOT_OPTIONS.map((boot) => {
                        const active = activeBoot.id === boot.id;
                        return (
                          <button
                            key={boot.id}
                            type="button"
                            title={boot.label}
                            aria-label={`Chuteira: ${boot.label}`}
                            aria-pressed={active}
                            onClick={() => {
                              sound.playToggle();
                              onUpdateStar({ ...star, bootColor: boot.color });
                            }}
                            className={`min-h-[42px] rounded-xl flex flex-col items-center justify-center p-1.5 cursor-pointer ${
                              active
                                ? 'bg-[#f2cb38]/20 ring-2 ring-[#f2cb38]'
                                : 'bg-black/30 hover:bg-white/10'
                            }`}
                          >
                            <span
                              className="w-6 h-3.5 rounded-t-md rounded-b-sm border border-white/25"
                              style={{
                                backgroundColor: boot.color,
                                borderBottomWidth: 3,
                                borderBottomColor: boot.soleColor,
                              }}
                            />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </section>
              </div>
            ) : (
              <div className="flex-1 min-h-0 overflow-y-auto">
                <div className="max-w-3xl mx-auto rounded-xl border border-white/10 bg-[#181a22] p-5 space-y-4">
                  <div className="flex items-center gap-3">
                    <User className="w-6 h-6 text-[#f2cb38]" />
                    <div>
                      <h2 className="font-display text-2xl font-bold text-white">
                        Sistema · Rumo ao Estrelato
                      </h2>
                      <p className="text-xs text-stone-400">
                        Resumo geral da sua trajetória e navegação rápida.
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center tabular-nums">
                    <StatTile label="Nível" value={star.level} />
                    <StatTile label="GER" value={star.overall} accent />
                    <StatTile label="Partidas" value={star.matches} />
                    <StatTile label="Gols" value={star.goals} accent />
                  </div>

                  <div className="border-t border-white/10 pt-4 flex flex-wrap items-center justify-between gap-3">
                    <p className="text-xs text-stone-300 max-w-md">
                      Na partida, quando estiver sem a bola, use Passe (ou tecla K) para pedir a bola aos companheiros.
                    </p>
                    <button
                      type="button"
                      onClick={onBack}
                      className="min-h-[40px] px-4 rounded-lg bg-white/10 hover:bg-white/18 text-xs font-bold text-white cursor-pointer"
                    >
                      Voltar ao Menu Principal
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </main>

      {/* ==================== PES-STYLE BOTTOM CONTROL BAR ==================== */}
      <footer className="relative z-20 shrink-0 border-t border-white/10 bg-[#0d0e12] px-3 sm:px-6 py-2 pb-safe">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-3 text-[11px] sm:text-xs text-stone-400">
          <div className="flex items-center gap-3 sm:gap-5 min-w-0 truncate tabular-nums">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1 text-stone-300 hover:text-white cursor-pointer whitespace-nowrap"
            >
              <span className="inline-flex h-4 w-4 items-center justify-center rounded-full border border-rose-400/70 text-[9px] font-bold text-rose-300">
                ←
              </span>
              <span>Voltar</span>
            </button>
            <span className="hidden sm:inline text-stone-600">|</span>
            <span className="truncate">
              #{star.number} {star.name || 'Craque'} · Nível {star.level} · GER {star.overall}
            </span>
          </div>

          <button
            type="button"
            onClick={onPlayMatch}
            className="inline-flex items-center gap-1.5 font-semibold text-[#f2cb38] hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            <span>Entrar em Campo</span>
          </button>
        </div>
      </footer>
    </div>
  );
}

function StatTile({
  label,
  value,
  accent,
}: {
  label: string;
  value: string | number;
  accent?: boolean;
}) {
  return (
    <div className="rounded-xl bg-black/30 py-2.5 px-2 text-center border border-white/[0.06]">
      <div
        className={`font-display text-2xl font-bold leading-none ${
          accent ? 'text-[#f2cb38]' : 'text-white'
        }`}
      >
        {value}
      </div>
      <div className="mt-1 text-[11px] text-stone-400">{label}</div>
    </div>
  );
}

function UpgradeRow({
  label,
  level,
  canUpgrade,
  onUpgrade,
}: {
  label: string;
  level: number;
  canUpgrade: boolean;
  onUpgrade: () => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between text-xs mb-1">
          <span className="font-medium text-white">{label}</span>
          <span className="tabular-nums text-stone-400">+{level}/10</span>
        </div>
        <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
          <div style={{ width: `${level * 10}%` }} className="h-full bg-[#14e0aa]" />
        </div>
      </div>
      <button
        type="button"
        disabled={!canUpgrade}
        onClick={onUpgrade}
        className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-0.5 shrink-0 ${
          canUpgrade
            ? 'btn-shine bg-[#f2cb38] text-[#14151a] hover:bg-[#ffd64a] cursor-pointer'
            : 'bg-white/[0.06] text-stone-500 cursor-not-allowed'
        }`}
      >
        <ArrowUpRight className="w-3.5 h-3.5" />
        <span>+1</span>
      </button>
    </div>
  );
}
