import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  Coins,
  Play,
  RotateCcw,
  Settings,
  Shield,
  Shirt,
  ShoppingBag,
  Sparkles,
  Trophy,
  Users,
} from 'lucide-react';
import { sound } from '../game/audio';
import {
  COMPETITIONS,
  getCompetitionById,
  getTeamById,
  getTeamsForCompetition,
  sortStandings,
} from '../game/leagues';
import {
  type CompetitionId,
  type KitVariant,
  type GrassHeight,
  type MasterLeagueSave,
  type StadiumStyle,
  type TimeOfDay,
  type TransferTarget,
  type Weather,
} from '../game/types';
import { AtmospherePicker, GrassHeightPicker, KitSelector, StadiumPicker } from './AtmospherePicker';
import { TeamCrest } from './TeamCrest';

interface MasterLeagueHubProps {
  save: MasterLeagueSave;
  timeOfDay: TimeOfDay;
  weather: Weather;
  stadiumStyle: StadiumStyle;
  grassHeight: GrassHeight;
  onChangeTimeOfDay: (v: TimeOfDay) => void;
  onChangeWeather: (v: Weather) => void;
  onChangeStadiumStyle: (v: StadiumStyle) => void;
  onChangeGrassHeight: (v: GrassHeight) => void;
  onChangeKit: (v: KitVariant) => void;
  onPlayNext: () => void;
  onBuyTransfer: (target: TransferTarget) => void;
  onNextSeason: () => void;
  onResetLeague: (leagueId?: CompetitionId, teamId?: string) => void;
  onBack: () => void;
}

type MasterTab = 'HOME' | 'MANAGEMENT' | 'MARKET' | 'TABLE' | 'SCHEDULE' | 'SYSTEM';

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
  if (Number.isNaN(num)) return [145, 22, 32];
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

/** Ensures white header navigation text always keeps strong contrast regardless of club color */
function buildClubHeaderTheme(primary: string, secondary: string) {
  const lumP = relativeLuminance(parseHexRgb(primary));
  const lumS = relativeLuminance(parseHexRgb(secondary));
  const baseSource = lumP > 0.42 && lumS < 0.36 ? secondary : primary;
  const darkenRatio = relativeLuminance(parseHexRgb(baseSource)) > 0.32 ? 0.62 : 0.28;
  const top = mixHex(baseSource, '#090a0f', darkenRatio);
  const bottom = mixHex(baseSource, '#05060a', Math.min(0.82, darkenRatio + 0.24));
  const accent = lumP > 0.22 ? primary : '#f2cb38';
  return { top, bottom, accent };
}

export function MasterLeagueHub({
  save,
  timeOfDay,
  weather,
  stadiumStyle,
  grassHeight,
  onChangeTimeOfDay,
  onChangeWeather,
  onChangeStadiumStyle,
  onChangeGrassHeight,
  onChangeKit,
  onPlayNext,
  onBuyTransfer,
  onNextSeason,
  onResetLeague,
  onBack,
}: MasterLeagueHubProps) {
  const [activeTab, setActiveTab] = useState<MasterTab>('HOME');
  const [headlineIndex, setHeadlineIndex] = useState<number>(0);
  const [newLeagueId, setNewLeagueId] = useState<CompetitionId>(save.leagueId);
  const [newTeamId, setNewTeamId] = useState<string>(save.teamId);

  const newLeagueTeams = useMemo(() => getTeamsForCompetition(newLeagueId), [newLeagueId]);

  const comp = getCompetitionById(save.leagueId);
  const myTeam = getTeamById(save.teamId);
  const sorted = useMemo(() => sortStandings(save.standings), [save.standings]);
  const totalRounds = save.fixtures.length;
  const seasonFinished = save.round >= totalRounds;
  const kitVariant: KitVariant = save.kitVariant ?? 'HOME';

  const currentRoundFixtures = !seasonFinished ? save.fixtures[save.round] ?? [] : [];
  const myFixture = currentRoundFixtures.find(
    ([h, a]) => h === save.teamId || a === save.teamId
  );
  const opponentId = myFixture
    ? myFixture[0] === save.teamId
      ? myFixture[1]
      : myFixture[0]
    : null;
  const opponentTeam = opponentId ? getTeamById(opponentId) : null;
  const isHomeFixture = myFixture ? myFixture[0] === save.teamId : true;
  const leaderId = sorted[0]?.teamId;
  const myRank = Math.max(1, sorted.findIndex((r) => r.teamId === save.teamId) + 1);
  const myRow = sorted.find((r) => r.teamId === save.teamId);
  const effectiveRating = Math.min(99, myTeam.rating + save.teamBonusRating);

  const headerTheme = useMemo(
    () => buildClubHeaderTheme(myTeam.primary, myTeam.secondary),
    [myTeam.primary, myTeam.secondary]
  );

  const followersCount = useMemo(() => {
    const base = effectiveRating * 9200 + save.titles * 185000 + (myRow?.won ?? 0) * 14250;
    const rankBonus = Math.max(0, 12 - myRank) * 11400;
    return (base + rankBonus + save.season * 18312).toLocaleString('pt-BR');
  }, [effectiveRating, save.titles, myRow?.won, myRank, save.season]);

  const upcomingMatches = useMemo(() => {
    const list: Array<{
      roundIdx: number;
      home: ReturnType<typeof getTeamById>;
      away: ReturnType<typeof getTeamById>;
      isHome: boolean;
      kickoff: string;
    }> = [];
    const kickoffs = ['21:00', '19:00', '20:00', '18:30'];
    for (let r = save.round; r < Math.min(totalRounds, save.round + 4); r++) {
      const match = save.fixtures[r]?.find(([h, a]) => h === save.teamId || a === save.teamId);
      if (!match) continue;
      list.push({
        roundIdx: r,
        home: getTeamById(match[0]),
        away: getTeamById(match[1]),
        isHome: match[0] === save.teamId,
        kickoff: kickoffs[r % kickoffs.length],
      });
    }
    return list;
  }, [save.round, save.fixtures, save.teamId, totalRounds]);

  const headlines = useMemo(() => {
    const availableDeals = save.transfers.filter((t) => !t.bought && save.budget >= t.price).length;
    if (seasonFinished) {
      const isChamp = leaderId === save.teamId;
      return [
        {
          kicker: `Temporada ${save.season} concluída`,
          title: isChamp
            ? `${myTeam.shortName} ergue a taça da ${comp.name}!`
            : `${myTeam.name} encerra a liga em ${myRank}º lugar.`,
          body: isChamp
            ? `Campanha histórica com ${myRow?.points ?? 0} pontos e ${myRow?.won ?? 0} vitórias. Prepare o elenco para defender o título na próxima temporada.`
            : `O elenco fecha o campeonato com ${myRow?.points ?? 0} pontos e já planeja os reforços para buscar o título na Temporada ${save.season + 1}.`,
        },
        {
          kicker: 'Balanço da Diretoria',
          title: `Cofre do clube fecha com € ${save.budget}M disponíveis.`,
          body: `Força atual do time em ${effectiveRating} GER. Use a pré-temporada para contratar reforços antes do início da nova jornada.`,
        },
      ];
    }

    return [
      {
        kicker: save.round === 0 ? 'Coletiva de Apresentação' : `Rodada ${save.round + 1} de ${totalRounds}`,
        title:
          save.round === 0
            ? `Técnico na estreia pelo ${myTeam.name}: "Vamos jogar um futebol de ataque."`
            : myRank === 1
              ? `${myTeam.name} lidera a ${comp.name} e defende a ponta em campo.`
              : `${myTeam.name} ocupa o ${myRank}º lugar e mira os líderes contra ${opponentTeam?.shortName ?? 'o rival'}.`,
        body:
          save.round === 0
            ? `O novo comandante deixou claro na entrevista coletiva que quer equipe intensa e ofensiva desde a rodada inicial da ${comp.name}.`
            : `Preparação encerrada no CT para encarar ${opponentTeam?.name ?? 'o adversário'} (${isHomeFixture ? 'em casa' : 'fora de casa'}).`,
      },
      {
        kicker: 'Próximo Compromisso',
        title: `${isHomeFixture ? myTeam.name : opponentTeam?.name} × ${isHomeFixture ? opponentTeam?.name : myTeam.name}`,
        body: `Duelo válido pela Rodada ${save.round + 1} no estádio de ${isHomeFixture ? myTeam.city : opponentTeam?.city ?? myTeam.city}. Equipe principal confirmada com força ${effectiveRating}.`,
      },
      {
        kicker: 'Mercado da Bola',
        title: `€ ${save.budget}M em caixa para reforçar o elenco.`,
        body:
          availableDeals > 0
            ? `Há ${availableDeals} ${availableDeals === 1 ? 'jogador acessível' : 'jogadores acessíveis'} no mercado neste momento para elevar o GER do time.`
            : 'Acumule premiações nas partidas da liga para desbloquear novos craques na janela de transferências.',
      },
    ];
  }, [
    seasonFinished,
    leaderId,
    save.teamId,
    save.season,
    save.budget,
    save.round,
    save.transfers,
    myTeam,
    comp.name,
    myRank,
    myRow,
    effectiveRating,
    totalRounds,
    opponentTeam,
    isHomeFixture,
  ]);

  const currentHeadline = headlines[headlineIndex % headlines.length];

  const switchTab = (tab: MasterTab) => {
    if (tab !== activeTab) {
      sound.playTap();
      setActiveTab(tab);
    }
  };

  const primaryPlayAction = !seasonFinished && opponentTeam ? onPlayNext : onNextSeason;
  const primaryPlayLabel =
    !seasonFinished && opponentTeam
      ? `Avançar · Rodada ${save.round + 1}`
      : `Iniciar Temp. ${save.season + 1}`;

  const leftNavItems: Array<{ id: MasterTab; label: string }> = [
    { id: 'HOME', label: 'Avançar o tempo' },
    { id: 'MANAGEMENT', label: 'Gerenciamento' },
    { id: 'MARKET', label: 'Mercado' },
  ];

  const rightNavItems: Array<{ id: MasterTab; label: string }> = [
    { id: 'TABLE', label: 'Classificação' },
    { id: 'SCHEDULE', label: 'Calendário' },
    { id: 'SYSTEM', label: 'Sistema' },
  ];

  return (
    <div className="animate-menu-enter relative h-full w-full overflow-hidden bg-[#121317] text-stone-100 flex flex-col select-none">
      {/* ==================== TOP PES MASTER LEAGUE CLUB HEADER ==================== */}
      <header
        className="relative z-20 shrink-0 border-b border-black/50 shadow-[0_6px_22px_rgba(0,0,0,0.45)] pt-safe"
        style={{
          background: `linear-gradient(180deg, ${headerTheme.top} 0%, ${headerTheme.bottom} 100%)`,
        }}
      >
        <div className="max-w-7xl mx-auto px-2.5 sm:px-5 h-12 sm:h-14 flex items-center justify-between gap-2">
          {/* Left Side: Back + Left Nav Tabs */}
          <div className="flex items-center gap-1 sm:gap-2 min-w-0 flex-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <button
              type="button"
              onClick={onBack}
              className="min-h-[34px] px-2.5 rounded-lg bg-black/28 hover:bg-black/45 text-[11px] sm:text-xs font-semibold text-white inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
              aria-label="Voltar ao menu principal"
            >
              <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">Menu</span>
            </button>

            <nav className="flex items-center gap-0.5 sm:gap-1" aria-label="Navegação principal do clube">
              {leftNavItems.map((item) => {
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => switchTab(item.id)}
                    aria-current={active ? 'page' : undefined}
                    className={`relative min-h-[36px] px-2.5 sm:px-3.5 rounded-lg text-[11px] sm:text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'text-white bg-white/16'
                        : 'text-white/78 hover:text-white hover:bg-white/8'
                    }`}
                  >
                    {item.label}
                    {active && (
                      <span
                        aria-hidden="true"
                        className="absolute inset-x-2.5 bottom-0.5 h-0.5 rounded-full bg-[#f2cb38]"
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

          {/* Right Side: Right Nav Tabs */}
          <div className="flex items-center justify-end gap-0.5 sm:gap-1 min-w-0 flex-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {rightNavItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => switchTab(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`relative min-h-[36px] px-2.5 sm:px-3.5 rounded-lg text-[11px] sm:text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'text-white bg-white/16'
                      : 'text-white/78 hover:text-white hover:bg-white/8'
                  }`}
                >
                  {item.label}
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-2.5 bottom-0.5 h-0.5 rounded-full bg-[#f2cb38]"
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
          <div className="max-w-7xl mx-auto h-full flex flex-col divide-y divide-white/[0.08]">
            {/* UPPER ROW: Editorial Press Spotlight (Left/Center) + Compact Classificação (Right) */}
            <div className="grid grid-cols-1 sm:grid-cols-12 sm:min-h-0 sm:flex-1 divide-y sm:divide-y-0 sm:divide-x divide-white/[0.08]">
              {/* Left & Center Spotlight Area (8 cols on horizontal screens) */}
              <section className="sm:col-span-8 grid grid-cols-1 md:grid-cols-12 min-h-[205px] sm:min-h-[225px] overflow-hidden bg-[#18191f]">
                {/* Left Manager Mini-Brief Column (echoing side press photo + caption in reference) */}
                <div className="hidden md:flex md:col-span-4 flex-col justify-between p-3.5 border-r border-white/[0.07] bg-gradient-to-b from-[#26231f] via-[#1c1a1c] to-[#131419] relative overflow-hidden">
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -top-10 -right-10 w-36 h-36 rounded-full opacity-25 blur-2xl"
                    style={{ backgroundColor: headerTheme.accent }}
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

                  {/* Stylized Coach Bust Silhouette in Press Lighting */}
                  <div className="relative my-auto flex items-center justify-center py-1">
                    <svg
                      viewBox="0 0 120 96"
                      className="w-24 h-20 text-stone-300/75 drop-shadow-[0_6px_14px_rgba(0,0,0,0.65)]"
                      fill="none"
                      aria-hidden="true"
                    >
                      <circle cx="60" cy="30" r="16" fill="currentColor" opacity="0.9" />
                      <path
                        d="M28 88c0-18 14-30 32-30s32 12 32 30"
                        fill="#1e222d"
                        stroke="currentColor"
                        strokeOpacity="0.35"
                        strokeWidth="1.5"
                      />
                      <path d="M53 58l7 16 7-16" fill="#f8fafc" opacity="0.88" />
                      <rect x="76" y="64" width="14" height="9" rx="2" fill={headerTheme.accent} opacity="0.85" />
                    </svg>
                  </div>

                  {/* Bottom Manager Briefing Quote */}
                  <div className="relative space-y-1 border-t border-white/10 pt-2">
                    <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-[#f2cb38]">
                      <span className="inline-flex items-center gap-1">
                        <Users className="w-3 h-3 shrink-0" />
                        <span>Comando Técnico</span>
                      </span>
                      <span className="text-stone-300 tabular-nums">GER {effectiveRating}</span>
                    </div>
                    <p className="text-[11px] font-medium text-stone-300 leading-snug line-clamp-2">
                      {myRank <= 3
                        ? 'Foco total na liderança e futebol ofensivo em casa.'
                        : 'Elenco fechado para buscar o topo da classificação.'}
                    </p>
                  </div>
                </div>

                {/* Center Feature Press Conference / Matchday Card (8 of 12 cols inside section) */}
                <div className="md:col-span-8 relative flex flex-col justify-between p-3.5 sm:p-5 overflow-hidden bg-[#1b1d25]">
                  {/* Stylized PES Sponsor-Backdrop Grid + Vignette */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 opacity-[0.16]"
                    style={{
                      backgroundImage: `radial-gradient(circle at 68% 32%, ${headerTheme.accent}66 0%, transparent 58%)`,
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
                        {i % 2 === 0 ? myTeam.shortName : comp.region.slice(0, 6)}
                      </div>
                    ))}
                  </div>
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#101116] via-[#14151b]/65 to-transparent"
                  />

                  {/* Top Row: Tag + Slide Arrows */}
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
                        aria-label="Notícia anterior"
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
                        aria-label="Próxima notícia"
                        className="min-h-[30px] min-w-[30px] flex items-center justify-center rounded-lg bg-black/35 hover:bg-white/15 text-stone-200 cursor-pointer"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Center Visual Emblem / Press Stage */}
                  <div className="relative z-10 my-auto py-2 flex items-center gap-3.5">
                    <div className="shrink-0 flex items-center justify-center rounded-2xl bg-black/40 border border-white/15 p-2 shadow-[0_6px_18px_rgba(0,0,0,0.45)]">
                      <TeamCrest kit={myTeam} size={42} />
                    </div>
                    {!seasonFinished && opponentTeam && (
                      <div className="flex items-center gap-2 text-xs text-stone-300">
                        <span className="text-stone-500 font-bold">VS</span>
                        <TeamCrest kit={opponentTeam} size={28} />
                        <div className="leading-tight">
                          <div className="font-semibold text-white">{opponentTeam.name}</div>
                          <div className="text-[10px] text-stone-400">
                            {isHomeFixture ? 'Em casa' : 'Fora'} · Força {opponentTeam.rating}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Editorial Headline & Pagination Dots */}
                  <div className="relative z-10 space-y-1.5">
                    <h2 className="font-display text-lg sm:text-2xl font-bold text-white leading-tight drop-shadow-[0_2px_6px_rgba(0,0,0,0.75)]">
                      {currentHeadline.title}
                    </h2>
                    <p className="text-[11px] sm:text-xs text-stone-300/95 leading-snug line-clamp-2 max-w-2xl">
                      {currentHeadline.body}
                    </p>

                    <div className="pt-1 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-1.5" role="tablist" aria-label="Destaques do clube">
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
                        onClick={primaryPlayAction}
                        className="btn-shine min-h-[36px] sm:min-h-[38px] px-3.5 sm:px-4 rounded-lg bg-[#f2cb38] hover:bg-[#ffd64a] text-[#14151a] font-display text-sm sm:text-lg font-extrabold tracking-wide inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer shadow-[0_4px_14px_rgba(242,203,56,0.28)]"
                      >
                        <Play className="w-3.5 h-3.5 sm:w-4 sm:h-4 fill-current shrink-0" />
                        <span>{primaryPlayLabel}</span>
                      </button>
                    </div>
                  </div>
                </div>
              </section>

              {/* Right Column: Live Compact Classificação (4 cols on horizontal screens) */}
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
                    Tabela completa
                  </button>
                </div>

                <div className="flex-1 min-h-0 overflow-y-auto divide-y divide-white/[0.05] px-2 py-1 [scrollbar-width:thin] [scrollbar-color:rgba(255,255,255,0.2)_transparent]">
                  {sorted.map((row, idx) => {
                    const team = getTeamById(row.teamId);
                    const isMine = row.teamId === save.teamId;
                    return (
                      <div
                        key={row.teamId}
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
                          <TeamCrest kit={team} size={18} />
                          <span className="uppercase tracking-wide truncate text-[11px] sm:text-xs">
                            {team.name}
                          </span>
                        </div>
                        <span
                          className={`font-bold shrink-0 ${
                            isMine ? 'text-[#f2cb38]' : 'text-stone-200'
                          }`}
                        >
                          {row.points}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </section>
            </div>

            {/* LOWER ROW: "Próximo" Horizontal Fixture Strip (Left/Center) + "Seguidores / Clube" Card (Right) */}
            <div className="grid grid-cols-1 sm:grid-cols-12 shrink-0 divide-y sm:divide-y-0 sm:divide-x divide-white/[0.08] bg-[#14151a]">
              {/* Próximo (Upcoming Fixtures Cards Strip - 8 cols) */}
              <section className="sm:col-span-8 flex flex-col">
                <div className="flex items-center justify-between px-3.5 py-1.5 border-b border-white/[0.06] bg-[#181920]">
                  <span className="text-xs font-semibold text-stone-300">Próximo</span>
                  <button
                    type="button"
                    onClick={() => switchTab('SCHEDULE')}
                    className="text-[11px] font-semibold text-stone-400 hover:text-white cursor-pointer"
                  >
                    Ver calendário ({Math.min(save.round + 1, totalRounds)}/{totalRounds})
                  </button>
                </div>

                {!seasonFinished && upcomingMatches.length > 0 ? (
                  <div className="grid grid-cols-2 sm:grid-cols-4 divide-x divide-white/[0.06]">
                    {upcomingMatches.map((fx, i) => {
                      const isNextMatch = i === 0;
                      return (
                        <button
                          key={fx.roundIdx}
                          type="button"
                          onClick={() => {
                            if (isNextMatch) onPlayNext();
                            else switchTab('SCHEDULE');
                          }}
                          className={`flex flex-col items-center justify-between gap-1 px-2 py-2 text-center cursor-pointer transition-colors ${
                            isNextMatch
                              ? 'bg-white/[0.06] hover:bg-white/[0.11]'
                              : 'hover:bg-white/[0.04]'
                          }`}
                        >
                          <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-stone-400">
                            <Trophy
                              className={`w-3 h-3 shrink-0 ${
                                isNextMatch ? 'text-[#f2cb38]' : 'text-stone-500'
                              }`}
                            />
                            <span className="truncate max-w-[110px]">
                              {isNextMatch ? 'Próxima partida' : `Rodada ${fx.roundIdx + 1}`}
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
                ) : (
                  <div className="flex items-center justify-between gap-3 px-4 py-3.5">
                    <div className="flex items-center gap-3">
                      <Trophy
                        className={`w-7 h-7 shrink-0 ${
                          leaderId === save.teamId ? 'text-[#f2cb38]' : 'text-stone-400'
                        }`}
                      />
                      <div>
                        <div className="font-display text-lg font-bold text-white">
                          {leaderId === save.teamId
                            ? 'Campeão da Temporada!'
                            : `Temporada encerrada em ${myRank}º lugar`}
                        </div>
                        <p className="text-xs text-stone-400">
                          Avance para a Temporada {save.season + 1} e receba +€ 15M de bônus.
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={onNextSeason}
                      className="btn-shine min-h-[40px] px-4 rounded-lg bg-[#f2cb38] text-[#14151a] font-display text-base font-extrabold cursor-pointer shrink-0"
                    >
                      Temp. {save.season + 1}
                    </button>
                  </div>
                )}
              </section>

              {/* Right Column: Seguidores & Clube / Orçamento (4 cols) */}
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
                      Orçamento
                    </span>
                    <div className="font-display text-xl font-extrabold text-[#14e0aa] leading-tight tabular-nums">
                      € {save.budget}M
                    </div>
                  </div>
                </div>

                <div className="px-3.5 py-2 flex items-center justify-between gap-2 bg-[#16171d]">
                  <div className="flex items-center gap-2 min-w-0 text-[11px] text-stone-300 tabular-nums">
                    <span className="rounded bg-white/[0.08] px-2 py-0.5 font-bold text-white shrink-0">
                      {myRank}º LUGAR
                    </span>
                    <span className="truncate">
                      Força <strong className="text-[#f2cb38]">{effectiveRating}</strong>
                      {save.teamBonusRating > 0 && (
                        <span className="text-[#14e0aa]"> (+{save.teamBonusRating})</span>
                      )}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => switchTab('MARKET')}
                    className="min-h-[30px] px-2.5 rounded-lg border border-white/15 bg-white/[0.06] hover:bg-white/[0.14] text-[11px] font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Reforços
                  </button>
                </div>
              </section>
            </div>
          </div>
        )}

        {/* ==================== FULL STANDINGS TAB ==================== */}
        {activeTab === 'TABLE' && (
          <div className="max-w-5xl mx-auto p-3 sm:p-5 h-full flex flex-col">
            <div className="flex items-center justify-between gap-3 mb-3 shrink-0">
              <div>
                <h2 className="font-display text-2xl font-bold text-white">
                  Classificação · {comp.name}
                </h2>
                <p className="text-xs text-stone-400 tabular-nums">
                  Temporada {save.season} · Rodada {Math.min(save.round + 1, totalRounds)} de {totalRounds}
                </p>
              </div>
              <button
                type="button"
                onClick={primaryPlayAction}
                className="btn-shine min-h-[40px] px-4 rounded-lg bg-[#f2cb38] text-[#14151a] font-display text-base font-extrabold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>{primaryPlayLabel}</span>
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto rounded-xl border border-white/10 bg-[#17181f]">
              <table className="w-full text-xs sm:text-sm tabular-nums">
                <thead className="sticky top-0 bg-[#1e2029] text-stone-400 border-b border-white/10">
                  <tr>
                    <th className="py-2.5 px-2.5 text-left font-semibold w-10">#</th>
                    <th className="py-2.5 px-2.5 text-left font-semibold">Clube</th>
                    <th className="py-2.5 px-2 text-center font-bold text-white">PTS</th>
                    <th className="py-2.5 px-2 text-center font-medium">J</th>
                    <th className="py-2.5 px-2 text-center font-medium">V</th>
                    <th className="py-2.5 px-2 text-center font-medium">E</th>
                    <th className="py-2.5 px-2 text-center font-medium">D</th>
                    <th className="py-2.5 px-2.5 text-right font-medium">SG</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {sorted.map((row, idx) => {
                    const team = getTeamById(row.teamId);
                    const isMine = row.teamId === save.teamId;
                    const gd = row.gf - row.ga;
                    return (
                      <tr
                        key={row.teamId}
                        className={
                          isMine
                            ? 'bg-[#f2cb38]/14 text-white font-semibold'
                            : 'text-stone-200 hover:bg-white/[0.03]'
                        }
                      >
                        <td className="py-2 px-2.5 text-stone-400">{idx + 1}</td>
                        <td className="py-2 px-2.5">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <TeamCrest kit={team} size={22} />
                            <span className="truncate">{team.name}</span>
                          </div>
                        </td>
                        <td className="py-2 px-2 text-center font-extrabold text-white">
                          {row.points}
                        </td>
                        <td className="py-2 px-2 text-center">{row.played}</td>
                        <td className="py-2 px-2 text-center">{row.won}</td>
                        <td className="py-2 px-2 text-center">{row.drawn}</td>
                        <td className="py-2 px-2 text-center">{row.lost}</td>
                        <td className="py-2 px-2.5 text-right">{gd > 0 ? `+${gd}` : gd}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ==================== TRANSFER MARKET TAB ==================== */}
        {activeTab === 'MARKET' && (
          <div className="max-w-5xl mx-auto p-3 sm:p-5 h-full flex flex-col">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-3 shrink-0">
              <div>
                <h2 className="font-display text-2xl font-bold text-white flex items-center gap-2">
                  <ShoppingBag className="w-5 h-5 text-[#f2cb38]" />
                  Mercado de Transferências
                </h2>
                <p className="text-xs text-stone-400">
                  Contrate reforços para elevar permanentemente o GER do elenco nesta liga.
                </p>
              </div>
              <div className="flex items-center gap-3">
                <div className="rounded-lg border border-[#14e0aa]/35 bg-[#14e0aa]/12 px-3 py-1.5 text-xs font-bold text-[#14e0aa] inline-flex items-center gap-1.5 tabular-nums">
                  <Coins className="w-4 h-4 shrink-0" />
                  <span>Caixa: € {save.budget}M</span>
                </div>
                <div className="rounded-lg border border-white/15 bg-white/[0.06] px-3 py-1.5 text-xs font-bold text-white tabular-nums">
                  GER {effectiveRating}
                </div>
              </div>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-2.5 content-start pr-1">
              {save.transfers.map((tr) => {
                const canAfford = save.budget >= tr.price && !tr.bought;
                return (
                  <div
                    key={tr.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#181a22] p-3.5"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-bold text-[#f2cb38]">
                          {tr.role}
                        </span>
                        <span className="text-sm font-bold text-white truncate">{tr.name}</span>
                      </div>
                      <div className="mt-1 text-xs text-stone-400 tabular-nums">
                        +{tr.ratingBoost} força no elenco · Valor{' '}
                        <strong className="text-stone-200">€ {tr.price}M</strong>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={!canAfford}
                      onClick={() => onBuyTransfer(tr)}
                      className={`min-h-[38px] px-3.5 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 ${
                        tr.bought
                          ? 'bg-[#14e0aa]/18 text-[#14e0aa] cursor-default'
                          : canAfford
                            ? 'btn-shine bg-[#f2cb38] text-[#14151a] hover:bg-[#ffd64a] cursor-pointer'
                            : 'bg-white/[0.06] text-stone-500 cursor-not-allowed'
                      }`}
                    >
                      {tr.bought ? 'Contratado' : 'Contratar'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ==================== CLUB MANAGEMENT TAB (KIT / STADIUM / WEATHER / SQUAD) ==================== */}
        {activeTab === 'MANAGEMENT' && (
          <div className="max-w-6xl mx-auto p-3 sm:p-5 h-full overflow-y-auto grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
            <section className="md:col-span-6 rounded-xl border border-white/10 bg-[#181a22] p-4 space-y-4">
              <div className="flex items-center gap-2 text-sm font-bold text-white">
                <Shirt className="w-4 h-4 text-[#f2cb38]" />
                <span>Uniforme & Escalação Titular</span>
              </div>

              <KitSelector
                team={myTeam}
                value={kitVariant}
                onChange={onChangeKit}
                label="Uniforme da equipe"
                number={10}
                accent="GOLD"
              />

              <div className="border-t border-white/10 pt-3">
                <span className="block text-xs font-medium text-stone-400 mb-2">
                  11 Titulares ({myTeam.shortName})
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 text-xs">
                  {myTeam.playerNames.map((name, idx) => (
                    <div
                      key={`${name}-${idx}`}
                      className="flex items-center gap-1.5 rounded-lg bg-black/25 border border-white/[0.06] px-2.5 py-1.5"
                    >
                      <span className="text-[10px] font-bold text-[#f2cb38] w-4 tabular-nums">
                        {idx + 1}
                      </span>
                      <span className="truncate text-stone-200">{name}</span>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            <section className="md:col-span-6 rounded-xl border border-white/10 bg-[#181a22] p-4 space-y-4">
              <div className="flex items-center gap-2 text-sm font-bold text-white">
                <Clock className="w-4 h-4 text-[#14e0aa]" />
                <span>Estádio & Condições da Partida</span>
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
                  onClick={primaryPlayAction}
                  className="btn-shine min-h-[42px] px-5 rounded-lg bg-[#f2cb38] text-[#14151a] font-display text-lg font-extrabold inline-flex items-center gap-2 cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>{primaryPlayLabel}</span>
                </button>
              </div>
            </section>
          </div>
        )}

        {/* ==================== FULL SEASON SCHEDULE TAB ==================== */}
        {activeTab === 'SCHEDULE' && (
          <div className="max-w-5xl mx-auto p-3 sm:p-5 h-full flex flex-col">
            <div className="flex items-center justify-between gap-3 mb-3 shrink-0">
              <div>
                <h2 className="font-display text-2xl font-bold text-white flex items-center gap-2">
                  <Calendar className="w-5 h-5 text-[#f2cb38]" />
                  Calendário da Temporada {save.season}
                </h2>
                <p className="text-xs text-stone-400">
                  Todos os confrontos do {myTeam.name} na {comp.name}.
                </p>
              </div>
              <button
                type="button"
                onClick={primaryPlayAction}
                className="btn-shine min-h-[40px] px-4 rounded-lg bg-[#f2cb38] text-[#14151a] font-display text-base font-extrabold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>{primaryPlayLabel}</span>
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 content-start pr-1">
              {save.fixtures.map((roundMatches, rIdx) => {
                const match = roundMatches.find(([h, a]) => h === save.teamId || a === save.teamId);
                if (!match) return null;
                const hTeam = getTeamById(match[0]);
                const aTeam = getTeamById(match[1]);
                const isDone = rIdx < save.round;
                const isCurrent = rIdx === save.round;
                return (
                  <div
                    key={rIdx}
                    className={`rounded-xl border p-3 flex items-center justify-between gap-2 ${
                      isCurrent
                        ? 'border-[#f2cb38]/60 bg-[#f2cb38]/10'
                        : isDone
                          ? 'border-white/[0.06] bg-[#15161c] opacity-60'
                          : 'border-white/10 bg-[#181a22]'
                    }`}
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider">
                        <span className={isCurrent ? 'text-[#f2cb38]' : 'text-stone-400'}>
                          Rodada {rIdx + 1}
                        </span>
                        <span className="text-stone-400">
                          {isDone ? 'Encerrada' : isCurrent ? 'Atual' : match[0] === save.teamId ? 'Casa' : 'Fora'}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-xs font-semibold text-white">
                        <TeamCrest kit={hTeam} size={20} />
                        <span className="truncate">{hTeam.shortName}</span>
                        <span className="text-stone-500">×</span>
                        <TeamCrest kit={aTeam} size={20} />
                        <span className="truncate">{aTeam.shortName}</span>
                      </div>
                    </div>

                    {isCurrent && (
                      <button
                        type="button"
                        onClick={onPlayNext}
                        className="min-h-[34px] px-3 rounded-lg bg-[#f2cb38] text-[#14151a] font-display text-sm font-extrabold cursor-pointer shrink-0"
                      >
                        Jogar
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ==================== SYSTEM / RESET TAB ==================== */}
        {activeTab === 'SYSTEM' && (
          <div className="max-w-3xl mx-auto p-4 sm:p-6 h-full overflow-y-auto space-y-4">
            <div className="rounded-xl border border-white/10 bg-[#181a22] p-5 space-y-4">
              <div className="flex items-center gap-3">
                <Shield className="w-6 h-6 text-[#f2cb38]" />
                <div>
                  <h2 className="font-display text-2xl font-bold text-white">
                    Sistema · Master League
                  </h2>
                  <p className="text-xs text-stone-400">
                    Resumo da carreira e opções da temporada atual.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center tabular-nums">
                <div className="rounded-lg bg-black/30 p-3 border border-white/[0.06]">
                  <div className="font-display text-2xl font-extrabold text-white">{save.season}</div>
                  <div className="text-[11px] text-stone-400">Temporada</div>
                </div>
                <div className="rounded-lg bg-black/30 p-3 border border-white/[0.06]">
                  <div className="font-display text-2xl font-extrabold text-[#f2cb38]">
                    {save.titles}
                  </div>
                  <div className="text-[11px] text-stone-400">Títulos</div>
                </div>
                <div className="rounded-lg bg-black/30 p-3 border border-white/[0.06]">
                  <div className="font-display text-2xl font-extrabold text-[#14e0aa]">
                    € {save.budget}M
                  </div>
                  <div className="text-[11px] text-stone-400">Caixa</div>
                </div>
                <div className="rounded-lg bg-black/30 p-3 border border-white/[0.06]">
                  <div className="font-display text-2xl font-extrabold text-white">
                    {effectiveRating}
                  </div>
                  <div className="text-[11px] text-stone-400">Força do Time</div>
                </div>
              </div>

              <div className="border-t border-white/10 pt-4 space-y-3">
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-stone-300">
                    Iniciar Nova Master League / Mudar de Clube
                  </h3>
                  <p className="text-xs text-stone-400 mt-0.5">
                    Escolha a liga e o clube desejado abaixo para começar uma nova carreira na Temporada 1.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <select
                    value={newLeagueId}
                    onChange={(e) => {
                      sound.playTap();
                      const nextL = e.target.value as CompetitionId;
                      setNewLeagueId(nextL);
                      const pool = getTeamsForCompetition(nextL);
                      if (pool.length > 0 && !pool.some((t) => t.id === newTeamId)) {
                        setNewTeamId(pool[0].id);
                      }
                    }}
                    aria-label="Liga da nova Master League"
                    className="w-full min-h-[40px] rounded-lg bg-black/40 border border-white/15 px-3 text-xs font-semibold text-white outline-none focus:border-[#f2cb38] cursor-pointer"
                  >
                    {COMPETITIONS.filter((c) => c.id !== 'selecoes').map((c) => (
                      <option key={c.id} value={c.id} className="bg-[#181a22]">
                        {c.name} ({getTeamsForCompetition(c.id).length})
                      </option>
                    ))}
                  </select>

                  <select
                    value={newTeamId}
                    onChange={(e) => {
                      sound.playTap();
                      setNewTeamId(e.target.value);
                    }}
                    aria-label="Clube da nova Master League"
                    className="w-full min-h-[40px] rounded-lg bg-black/40 border border-white/15 px-3 text-xs font-semibold text-white outline-none focus:border-[#f2cb38] cursor-pointer"
                  >
                    {newLeagueTeams.map((t) => (
                      <option key={t.id} value={t.id} className="bg-[#181a22]">
                        {t.name} (GER {t.rating})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={onBack}
                    className="min-h-[40px] px-4 rounded-lg bg-white/10 hover:bg-white/18 text-xs font-bold text-white inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Settings className="w-3.5 h-3.5" />
                    <span>Voltar ao Menu Principal</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onResetLeague(newLeagueId, newTeamId);
                      setActiveTab('HOME');
                    }}
                    className="min-h-[40px] px-4 rounded-lg border border-rose-400/40 bg-rose-500/15 hover:bg-rose-500/25 text-xs font-bold text-rose-200 inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Iniciar com {getTeamById(newTeamId).shortName}</span>
                  </button>
                </div>
              </div>
            </div>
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
              {comp.name} · Rodada {Math.min(save.round + 1, totalRounds)}/{totalRounds}
            </span>
          </div>

          <button
            type="button"
            onClick={primaryPlayAction}
            className="inline-flex items-center gap-1.5 font-semibold text-[#f2cb38] hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            <span>{primaryPlayLabel}</span>
          </button>
        </div>
      </footer>
    </div>
  );
}
