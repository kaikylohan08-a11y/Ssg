import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  ChevronRight,
  Play,
  Shuffle,
  Star,
  X,
} from 'lucide-react';
import { sound } from '../game/audio';
import {
  ALL_TEAMS,
  applyKitVariant,
  COMPETITIONS,
  getCompetitionById,
  getTeamById,
  getTeamsForCompetition,
} from '../game/leagues';
import {
  CAMERA_LABELS,
  type CameraPreset,
  type CompetitionId,
  type CompetitionInfo,
  DIFFICULTY_LABELS,
  type Difficulty,
  KIT_VARIANT_LABELS,
  type KitVariant,
  type MatchDuration,
  type GrassHeight,
  STADIUM_STYLE_LABELS,
  type StadiumStyle,
  type TeamKit,
  TIME_OF_DAY_LABELS,
  type TimeOfDay,
  WEATHER_LABELS,
  type Weather,
} from '../game/types';
import { AtmospherePicker, GrassHeightPicker, KitSelector, StadiumPicker } from './AtmospherePicker';
import { LeagueFlag, LeagueLogo } from './LeagueLogo';
import { PlayerShowcase3D } from './PlayerShowcase3D';
import { TeamCrest } from './TeamCrest';

export interface QuickMatchHubProps {
  competitionId: CompetitionId;
  homeTeamId: string;
  awayTeamId: string;
  homeKitVariant: KitVariant;
  awayKitVariant: KitVariant;
  timeOfDay: TimeOfDay;
  weather: Weather;
  stadiumStyle: StadiumStyle;
  grassHeight: GrassHeight;
  difficulty: Difficulty;
  duration: MatchDuration;
  cameraPreset: CameraPreset;
  onChangeCompetition: (id: CompetitionId) => void;
  onChangeHomeTeam: (id: string) => void;
  onChangeAwayTeam: (id: string) => void;
  onChangeHomeKit: (v: KitVariant) => void;
  onChangeAwayKit: (v: KitVariant) => void;
  onChangeTimeOfDay: (v: TimeOfDay) => void;
  onChangeWeather: (v: Weather) => void;
  onChangeStadiumStyle: (v: StadiumStyle) => void;
  onChangeGrassHeight: (v: GrassHeight) => void;
  onChangeDifficulty: (d: Difficulty) => void;
  onChangeDuration: (d: MatchDuration) => void;
  onChangeCamera: (c: CameraPreset) => void;
  onStartMatch: () => void;
  onBack: () => void;
}

type Step = 'SELECT_TEAMS' | 'PRE_MATCH';
type SideView = 'LEAGUES' | 'TEAMS';
type PreMatchModal = 'NONE' | 'UNIFORME' | 'ESTADIO' | 'PLANO' | 'CONFIG';

const SELECT_CLASS =
  'w-full min-h-[40px] rounded-xl bg-black/35 border border-white/15 px-3 text-xs font-semibold text-white outline-none transition-colors hover:border-white/30 focus:border-[#f2cb38] cursor-pointer';

function getTeamSectorStats(team: TeamKit) {
  let hash = 0;
  for (let i = 0; i < team.id.length; i++) {
    hash = (hash * 31 + team.id.charCodeAt(i)) >>> 0;
  }
  const at = Math.max(62, Math.min(97, team.rating + ((hash % 5) - 2)));
  const mc = Math.max(62, Math.min(96, team.rating + (((hash >> 3) % 5) - 2)));
  const zg = Math.max(62, Math.min(95, team.rating + (((hash >> 6) % 5) - 2)));
  const stars =
    team.rating >= 89 ? 5 : team.rating >= 83 ? 4.5 : team.rating >= 78 ? 4 : team.rating >= 73 ? 3.5 : 3;
  return { at, mc, zg, stars };
}

function StarRatingRow({ stars }: { stars: number }) {
  const full = Math.floor(stars);
  const half = stars - full >= 0.5;
  return (
    <div className="flex items-center gap-0.5" aria-label={`${stars} de 5 estrelas`}>
      {[0, 1, 2, 3, 4].map((idx) => {
        const filled = idx < full || (idx === full && half);
        return (
          <Star
            key={idx}
            className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${
              filled ? 'text-[#eab308] fill-[#eab308]' : 'text-slate-300 fill-slate-300'
            }`}
          />
        );
      })}
    </div>
  );
}

/** Shared PES deep indigo background with sweeping diagonal multi-color corner ribbons */
function PesArenaBackdrop() {
  return (
    <svg
      viewBox="0 0 1440 810"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 h-full w-full z-0"
    >
      <defs>
        <radialGradient id="qmBg" cx="50%" cy="46%" r="72%">
          <stop offset="0%" stopColor="#261763" />
          <stop offset="65%" stopColor="#1b0f47" />
          <stop offset="100%" stopColor="#120833" />
        </radialGradient>
      </defs>
      <rect width="1440" height="810" fill="url(#qmBg)" />

      {/* Top-Left diagonal ribbons */}
      <path d="M -40 -40 L 210 -40 C 80 120 15 310 -40 490 Z" fill="#14e0aa" opacity="0.88" />
      <path d="M -40 -40 L 260 -40 C 120 145 45 340 -40 560 Z" fill="#1bd2ec" opacity="0.72" />
      <path d="M 190 -40 L 315 -40 C 155 150 75 350 -40 600 L -40 515 C 60 300 135 120 190 -40 Z" fill="#e2485c" opacity="0.92" />

      {/* Bottom-Right diagonal ribbons */}
      <path d="M 1480 850 L 1170 850 C 1315 690 1395 490 1480 280 Z" fill="#f2cb38" opacity="0.9" />
      <path d="M 1480 850 L 1110 850 C 1265 675 1355 460 1480 215 Z" fill="#14e0aa" opacity="0.82" />
      <path d="M 1220 850 L 1045 850 C 1225 655 1320 435 1480 175 L 1480 250 C 1335 480 1255 680 1220 850 Z" fill="#e2485c" opacity="0.9" />
    </svg>
  );
}

interface SideSelectorColumnProps {
  sideLabel: 'Em casa' | 'Fora';
  view: SideView;
  activeLeague: CompetitionInfo;
  selectedTeam: TeamKit;
  leagueTeams: TeamKit[];
  onSetView: (v: SideView) => void;
  onSelectLeague: (compId: CompetitionId) => void;
  onSelectTeam: (teamId: string) => void;
}

function SideSelectorColumn({
  sideLabel,
  view,
  activeLeague,
  selectedTeam,
  leagueTeams,
  onSetView,
  onSelectLeague,
  onSelectTeam,
}: SideSelectorColumnProps) {
  const stats = useMemo(() => getTeamSectorStats(selectedTeam), [selectedTeam]);

  return (
    <section className="flex flex-col min-h-0 rounded-xl overflow-hidden border border-white/15 shadow-[0_14px_36px_rgba(0,0,0,0.45)] bg-[#e9ecf2] text-[#141824]">
      {/* Dark Header Banner ("Em casa" / "Fora" + Active League Subtitle + Switch Button) */}
      <div className="shrink-0 bg-[#0d0a29]/95 px-3 py-2 sm:px-4 sm:py-2.5 flex items-center justify-between gap-2 border-b border-white/10 text-white">
        <div className="w-16 shrink-0" />
        <div className="text-center min-w-0">
          <div className="font-display text-lg sm:text-2xl font-bold leading-none tracking-wide">
            {sideLabel}
          </div>
          <div className="mt-0.5 text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider text-indigo-200/85 truncate">
            {activeLeague.name}
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            sound.playTap();
            onSetView(view === 'TEAMS' ? 'LEAGUES' : 'TEAMS');
          }}
          className="min-h-[28px] px-2.5 rounded-md bg-white/14 hover:bg-white/24 text-[10px] sm:text-[11px] font-bold text-[#f2cb38] inline-flex items-center justify-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span>{view === 'TEAMS' ? 'Trocar liga' : 'Ver times'}</span>
        </button>
      </div>

      {/* PANEL BODY */}
      {view === 'LEAGUES' ? (
        <div className="flex-1 min-h-0 flex flex-col divide-y divide-slate-300/80 overflow-hidden">
          {/* Highlighted Selected League Emblem Box */}
          <button
            type="button"
            onClick={() => {
              sound.playConfirm();
              onSetView('TEAMS');
            }}
            className="shrink-0 bg-[#f6f8fc] hover:bg-white px-3 py-1.5 sm:py-2.5 flex items-center justify-between sm:flex-col sm:justify-center gap-2 sm:gap-1 text-left sm:text-center cursor-pointer transition-colors"
          >
            <div className="flex items-center gap-2 min-w-0">
              <div className="sm:hidden shrink-0">
                <LeagueLogo competition={activeLeague} size={34} />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 sm:justify-center">
                  <span className="font-display text-sm sm:text-xl font-extrabold uppercase tracking-tight text-[#141824] truncate">
                    {activeLeague.name}
                  </span>
                  <LeagueFlag id={activeLeague.id} />
                </div>
                <span className="sm:hidden text-[10px] font-semibold text-teal-700 inline-flex items-center gap-0.5">
                  <span>Ver {getTeamsForCompetition(activeLeague.id).length} times</span>
                  <ChevronRight className="w-3 h-3" />
                </span>
              </div>
            </div>
            <div className="hidden sm:block my-0.5">
              <LeagueLogo competition={activeLeague} size={48} />
            </div>
            <span className="hidden sm:inline-flex text-[11px] font-semibold text-teal-700 items-center gap-0.5">
              <span>Ver {getTeamsForCompetition(activeLeague.id).length} times desta liga</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </span>
          </button>

          {/* Scrollable List of All Leagues with Logos */}
          <div className="flex-1 min-h-0 overflow-y-auto divide-y divide-slate-300/70 bg-[#dfe3ec] [scrollbar-width:thin] [scrollbar-color:rgba(20,24,36,0.28)_transparent]">
            {COMPETITIONS.map((comp) => {
              const active = comp.id === activeLeague.id;
              return (
                <button
                  key={comp.id}
                  type="button"
                  onClick={() => {
                    sound.playConfirm();
                    onSelectLeague(comp.id);
                    onSetView('TEAMS');
                  }}
                  aria-pressed={active}
                  className={`w-full min-h-[38px] sm:min-h-[42px] px-3 py-1.5 flex items-center justify-between gap-2 text-left cursor-pointer transition-colors ${
                    active
                      ? 'bg-white text-[#0f172a] font-extrabold'
                      : 'hover:bg-white/75 text-slate-800 font-semibold'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <LeagueLogo competition={comp} size={24} />
                    <span className="text-xs sm:text-sm truncate">{comp.name}</span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <LeagueFlag id={comp.id} />
                    <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="flex-1 min-h-0 flex flex-col divide-y divide-slate-300/80 overflow-hidden">
          {/* Selected Club Preview Card (Team Name in teal + Crest + AT / MC / ZG bars + Stars) */}
          <div className="shrink-0 bg-[#f6f8fc] px-3 py-1.5 sm:px-4 sm:py-2.5">
            <div className="flex items-center justify-between gap-2 mb-1">
              <h2 className="font-display text-base sm:text-xl font-extrabold uppercase tracking-wide text-[#0d9488] truncate leading-none">
                {selectedTeam.name}
              </h2>
              <button
                type="button"
                onClick={() => {
                  sound.playTap();
                  onSetView('LEAGUES');
                }}
                className="text-[10px] sm:text-[11px] font-bold text-slate-600 hover:text-[#0f172a] inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ArrowLeft className="w-3 h-3" />
                <span>Ligas</span>
              </button>
            </div>

            <div className="flex items-center gap-3 sm:gap-5">
              <div className="shrink-0 flex flex-col items-center">
                <TeamCrest kit={selectedTeam} size={52} />
              </div>

              <div className="flex-1 min-w-0 space-y-1">
                {/* AT */}
                <div className="flex items-center gap-2 text-[10px] sm:text-[11px] font-extrabold tabular-nums">
                  <span className="w-6 text-slate-700">AT</span>
                  <div className="flex-1 h-2 rounded-full bg-slate-300 overflow-hidden">
                    <div
                      style={{ width: `${stats.at}%` }}
                      className="h-full rounded-full bg-[#e11d48]"
                    />
                  </div>
                  <span className="w-6 text-right text-slate-800">{stats.at}</span>
                </div>

                {/* MC */}
                <div className="flex items-center gap-2 text-[10px] sm:text-[11px] font-extrabold tabular-nums">
                  <span className="w-6 text-slate-700">MC</span>
                  <div className="flex-1 h-2 rounded-full bg-slate-300 overflow-hidden">
                    <div
                      style={{ width: `${stats.mc}%` }}
                      className="h-full rounded-full bg-[#16a34a]"
                    />
                  </div>
                  <span className="w-6 text-right text-slate-800">{stats.mc}</span>
                </div>

                {/* ZG */}
                <div className="flex items-center gap-2 text-[10px] sm:text-[11px] font-extrabold tabular-nums">
                  <span className="w-6 text-slate-700">ZG</span>
                  <div className="flex-1 h-2 rounded-full bg-slate-300 overflow-hidden">
                    <div
                      style={{ width: `${stats.zg}%` }}
                      className="h-full rounded-full bg-[#0891b2]"
                    />
                  </div>
                  <span className="w-6 text-right text-slate-800">{stats.zg}</span>
                </div>

                <div className="pt-0.5 flex items-center justify-between gap-2">
                  <StarRatingRow stars={stats.stars} />
                  <span className="text-[10px] font-bold text-slate-500 tabular-nums">
                    GER {selectedTeam.rating}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Scrollable Teams List in Chosen League */}
          <div className="flex-1 min-h-0 overflow-y-auto divide-y divide-slate-300/70 bg-[#dfe3ec] [scrollbar-width:thin] [scrollbar-color:rgba(20,24,36,0.28)_transparent]">
            {leagueTeams.map((team) => {
              const selected = team.id === selectedTeam.id;
              return (
                <button
                  key={team.id}
                  type="button"
                  onClick={() => {
                    sound.playTap();
                    onSelectTeam(team.id);
                  }}
                  aria-pressed={selected}
                  className={`w-full min-h-[40px] px-3 py-1.5 flex items-center justify-between gap-2 text-left cursor-pointer transition-colors ${
                    selected
                      ? 'bg-white text-[#0d9488] font-extrabold ring-inset ring-2 ring-[#0d9488]/60'
                      : 'hover:bg-white/75 text-slate-800 font-semibold'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <TeamCrest kit={team} size={24} />
                    <span className="text-xs sm:text-sm uppercase tracking-tight truncate">
                      {team.name}
                    </span>
                  </div>
                  <span className="text-xs font-bold text-slate-600 tabular-nums shrink-0">
                    {team.rating}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}

export function QuickMatchHub({
  competitionId,
  homeTeamId,
  awayTeamId,
  homeKitVariant,
  awayKitVariant,
  timeOfDay,
  weather,
  stadiumStyle,
  grassHeight,
  difficulty,
  duration,
  cameraPreset,
  onChangeCompetition,
  onChangeHomeTeam,
  onChangeAwayTeam,
  onChangeHomeKit,
  onChangeAwayKit,
  onChangeTimeOfDay,
  onChangeWeather,
  onChangeStadiumStyle,
  onChangeGrassHeight,
  onChangeDifficulty,
  onChangeDuration,
  onChangeCamera,
  onStartMatch,
  onBack,
}: QuickMatchHubProps) {
  const [step, setStep] = useState<Step>('SELECT_TEAMS');
  const [activeModal, setActiveModal] = useState<PreMatchModal>('NONE');

  const homeTeam = getTeamById(homeTeamId);
  const awayTeam = getTeamById(awayTeamId);

  const [homeLeagueId, setHomeLeagueId] = useState<CompetitionId>(
    () => homeTeam.leagueId ?? competitionId
  );
  const [awayLeagueId, setAwayLeagueId] = useState<CompetitionId>(
    () => awayTeam.leagueId ?? competitionId
  );

  // Start Home showing selected club card + team list, and Away showing league logos list (matching reference #1)
  const [homeView, setHomeView] = useState<SideView>('TEAMS');
  const [awayView, setAwayView] = useState<SideView>('LEAGUES');

  const homeLeagueInfo = getCompetitionById(homeLeagueId);
  const awayLeagueInfo = getCompetitionById(awayLeagueId);
  const homeLeagueTeams = useMemo(() => getTeamsForCompetition(homeLeagueId), [homeLeagueId]);
  const awayLeagueTeams = useMemo(() => getTeamsForCompetition(awayLeagueId), [awayLeagueId]);

  const homePreview = useMemo(
    () => applyKitVariant(homeTeam, homeKitVariant),
    [homeTeam, homeKitVariant]
  );
  const awayPreview = useMemo(
    () => applyKitVariant(awayTeam, awayKitVariant),
    [awayTeam, awayKitVariant]
  );

  const handleSelectHomeLeague = (nextCompId: CompetitionId) => {
    setHomeLeagueId(nextCompId);
    onChangeCompetition(nextCompId);
    const teams = getTeamsForCompetition(nextCompId);
    if (teams.length > 0 && !teams.some((t) => t.id === homeTeamId)) {
      const candidate = teams.find((t) => t.id !== awayTeamId) ?? teams[0];
      onChangeHomeTeam(candidate.id);
    }
  };

  const handleSelectAwayLeague = (nextCompId: CompetitionId) => {
    setAwayLeagueId(nextCompId);
    const teams = getTeamsForCompetition(nextCompId);
    if (teams.length > 0 && !teams.some((t) => t.id === awayTeamId)) {
      const candidate = teams.find((t) => t.id !== homeTeamId) ?? teams[0];
      onChangeAwayTeam(candidate.id);
    }
  };

  const handleRandomTeams = () => {
    sound.playToggle();
    const h = ALL_TEAMS[Math.floor(Math.random() * ALL_TEAMS.length)];
    const poolAway = ALL_TEAMS.filter((t) => t.id !== h.id);
    const a = poolAway[Math.floor(Math.random() * poolAway.length)];
    setHomeLeagueId(h.leagueId);
    setAwayLeagueId(a.leagueId);
    onChangeHomeTeam(h.id);
    onChangeAwayTeam(a.id);
    setHomeView('TEAMS');
    setAwayView('TEAMS');
  };

  const handleSwapSides = () => {
    sound.playTap();
    const prevHomeId = homeTeam.id;
    const prevHomeLeague = homeLeagueId;
    setHomeLeagueId(awayLeagueId);
    setAwayLeagueId(prevHomeLeague);
    onChangeHomeTeam(awayTeam.id);
    onChangeAwayTeam(prevHomeId);
  };

  const handleAdvanceToPreMatch = () => {
    sound.playConfirm();
    setActiveModal('NONE');
    setStep('PRE_MATCH');
  };

  /* ==================== STEP 1: PES LEAGUE & TEAM SELECTOR ==================== */
  if (step === 'SELECT_TEAMS') {
    return (
      <div className="animate-menu-enter relative h-full w-full overflow-hidden bg-[#160b3f] text-white flex flex-col select-none">
        <PesArenaBackdrop />

        {/* Compact Top Title Strip */}
        <header className="relative z-10 shrink-0 px-3 sm:px-6 pt-2 pt-safe flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="font-display text-lg sm:text-2xl font-extrabold italic tracking-wide text-white truncate">
              Partida Rápida · Seleção de Times
            </span>
          </div>

          <div className="text-[11px] sm:text-xs font-semibold text-indigo-200/90 whitespace-nowrap shrink-0 tabular-nums">
            {homeTeam.shortName} × {awayTeam.shortName}
          </div>
        </header>

        {/* Two Side-by-Side PES Columns ("Em casa" | "Fora") */}
        <main className="relative z-10 flex-1 min-h-0 px-3 sm:px-8 py-2 sm:py-3 flex items-stretch">
          <div className="max-w-5xl mx-auto w-full h-full grid grid-cols-2 gap-3 sm:gap-8">
            <SideSelectorColumn
              sideLabel="Em casa"
              view={homeView}
              activeLeague={homeLeagueInfo}
              selectedTeam={homeTeam}
              leagueTeams={homeLeagueTeams}
              onSetView={setHomeView}
              onSelectLeague={handleSelectHomeLeague}
              onSelectTeam={(id) => {
                if (id === awayTeamId) {
                  handleSwapSides();
                } else {
                  onChangeHomeTeam(id);
                }
              }}
            />

            <SideSelectorColumn
              sideLabel="Fora"
              view={awayView}
              activeLeague={awayLeagueInfo}
              selectedTeam={awayTeam}
              leagueTeams={awayLeagueTeams}
              onSetView={setAwayView}
              onSelectLeague={handleSelectAwayLeague}
              onSelectTeam={(id) => {
                if (id === homeTeamId) {
                  handleSwapSides();
                } else {
                  onChangeAwayTeam(id);
                }
              }}
            />
          </div>
        </main>

        {/* Bottom Control Bar + Avançar Button */}
        <footer className="relative z-10 shrink-0 bg-[#0d0826]/85 border-t border-white/10 px-3 sm:px-8 py-2 pb-safe">
          <div className="max-w-5xl mx-auto flex items-center justify-between gap-2 sm:gap-4">
            <div className="flex items-center gap-2 sm:gap-4 min-w-0">
              <button
                type="button"
                onClick={onBack}
                className="min-h-[36px] px-2.5 sm:px-3 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold text-white inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
                <span>Voltar</span>
              </button>

              <button
                type="button"
                onClick={handleRandomTeams}
                className="min-h-[36px] px-2.5 sm:px-3 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold text-indigo-100 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Shuffle className="w-3.5 h-3.5 text-[#14e0aa] shrink-0" />
                <span>Aleatório</span>
              </button>
            </div>

            <button
              type="button"
              onClick={handleAdvanceToPreMatch}
              className="btn-shine min-h-[40px] sm:min-h-[44px] px-4 sm:px-7 rounded-xl bg-[#f2cb38] hover:bg-[#ffd64a] text-[#140d33] font-display text-base sm:text-xl font-extrabold tracking-wide inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer shadow-[0_6px_18px_rgba(242,203,56,0.3)]"
            >
              <span>Avançar</span>
              <ChevronRight className="w-5 h-5 shrink-0" />
            </button>
          </div>
        </footer>
      </div>
    );
  }

  /* ==================== STEP 2: PRE-MATCH LINEUP & SETTINGS HUB ==================== */
  return (
    <div className="animate-menu-enter relative h-full w-full overflow-hidden bg-[#160b3f] text-white flex flex-col select-none">
      <PesArenaBackdrop />

      {/* Main Center Stage: Home Player | Lineups & Crests | Away Player */}
      <main className="relative z-10 flex-1 min-h-0 px-2 sm:px-6 pt-3 sm:pt-4 pb-1 flex items-center justify-center overflow-hidden">
        <div className="max-w-6xl w-full h-full grid grid-cols-12 items-center gap-1 sm:gap-4">
          {/* Left 3D Player Model (Mandante) */}
          <div className="col-span-3 sm:col-span-3 h-full min-h-[160px] flex items-center justify-center overflow-hidden">
            <PlayerShowcase3D
              kit={homePreview}
              pose="HOME"
              number={10}
              className="w-full h-full max-h-[380px]"
            />
          </div>

          {/* Center Team Crests & Starting XIs */}
          <div className="col-span-6 sm:col-span-6 h-full min-h-0 flex flex-col items-center justify-center overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {/* Crests & Centered Competition Emblem */}
            <div className="flex items-center justify-center gap-3 sm:gap-6 shrink-0">
              <div className="flex flex-col items-center">
                <TeamCrest kit={homePreview} size={62} />
              </div>
              <div className="flex flex-col items-center">
                <LeagueLogo competition={homeLeagueInfo} size={36} />
              </div>
              <div className="flex flex-col items-center">
                <TeamCrest kit={awayPreview} size={62} />
              </div>
            </div>

            {/* Club Names & Starting XI Columns */}
            <div className="mt-2 sm:mt-3 w-full max-w-md grid grid-cols-2 gap-3 sm:gap-6 text-center">
              {/* Home XI */}
              <div className="min-w-0">
                <h2 className="font-display text-sm sm:text-xl font-extrabold uppercase tracking-wide text-white truncate">
                  {homeTeam.name}
                </h2>
                <ul className="mt-1 space-y-0.5 text-[9.5px] sm:text-xs font-medium uppercase tracking-wide text-indigo-100/90 leading-tight">
                  {homeTeam.playerNames.map((player, idx) => (
                    <li key={idx} className="truncate">
                      {player}
                      {idx === 0 ? ' (GO)' : idx === 7 ? ' (C)' : ''}
                    </li>
                  ))}
                </ul>
              </div>

              {/* Away XI */}
              <div className="min-w-0">
                <h2 className="font-display text-sm sm:text-xl font-extrabold uppercase tracking-wide text-white truncate">
                  {awayTeam.name}
                </h2>
                <ul className="mt-1 space-y-0.5 text-[9.5px] sm:text-xs font-medium uppercase tracking-wide text-indigo-100/90 leading-tight">
                  {awayTeam.playerNames.map((player, idx) => (
                    <li key={idx} className="truncate">
                      {player}
                      {idx === 0 ? ' (GO)' : idx === 7 ? ' (C)' : ''}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          {/* Right 3D Player Model (Visitante) */}
          <div className="col-span-3 sm:col-span-3 h-full min-h-[160px] flex items-center justify-center overflow-hidden">
            <PlayerShowcase3D
              kit={awayPreview}
              pose="AWAY"
              number={9}
              className="w-full h-full max-h-[380px]"
            />
          </div>
        </div>
      </main>

      {/* Bottom 5 White PES Action Tiles ("Uniforme | Estádio | Início | Plano de jogo | Configurações gerais") */}
      <footer className="relative z-20 shrink-0 px-2 sm:px-6 pb-2 pt-1 pb-safe bg-gradient-to-t from-[#0d0724]/90 via-[#0d0724]/55 to-transparent">
        <div className="max-w-6xl mx-auto space-y-1.5">
          <div className="grid grid-cols-5 gap-1.5 sm:gap-2.5">
            <button
              type="button"
              onClick={() => {
                sound.playTap();
                setActiveModal(activeModal === 'UNIFORME' ? 'NONE' : 'UNIFORME');
              }}
              aria-pressed={activeModal === 'UNIFORME'}
              className={`min-h-[42px] sm:min-h-[46px] rounded px-1.5 sm:px-3 text-[11px] sm:text-sm font-bold whitespace-nowrap truncate cursor-pointer shadow-md transition-colors ${
                activeModal === 'UNIFORME'
                  ? 'bg-[#f2cb38] text-[#141824]'
                  : 'bg-[#f1f3f8]/95 hover:bg-white text-[#1e2433]'
              }`}
            >
              Uniforme
            </button>

            <button
              type="button"
              onClick={() => {
                sound.playTap();
                setActiveModal(activeModal === 'ESTADIO' ? 'NONE' : 'ESTADIO');
              }}
              aria-pressed={activeModal === 'ESTADIO'}
              className={`min-h-[42px] sm:min-h-[46px] rounded px-1.5 sm:px-3 text-[11px] sm:text-sm font-bold whitespace-nowrap truncate cursor-pointer shadow-md transition-colors ${
                activeModal === 'ESTADIO'
                  ? 'bg-[#f2cb38] text-[#141824]'
                  : 'bg-[#f1f3f8]/95 hover:bg-white text-[#1e2433]'
              }`}
            >
              Estádio
            </button>

            <button
              type="button"
              onClick={onStartMatch}
              className="btn-shine min-h-[42px] sm:min-h-[46px] rounded px-1.5 sm:px-3 bg-white hover:bg-[#ecfdf5] text-[#059669] ring-2 ring-[#14e0aa] text-xs sm:text-base font-extrabold inline-flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer shadow-[0_6px_18px_rgba(20,224,170,0.35)]"
            >
              <Play className="w-3.5 h-3.5 fill-current shrink-0 hidden sm:inline" />
              <span>Início</span>
            </button>

            <button
              type="button"
              onClick={() => {
                sound.playTap();
                setActiveModal(activeModal === 'PLANO' ? 'NONE' : 'PLANO');
              }}
              aria-pressed={activeModal === 'PLANO'}
              className={`min-h-[42px] sm:min-h-[46px] rounded px-1.5 sm:px-3 text-[11px] sm:text-sm font-bold whitespace-nowrap truncate cursor-pointer shadow-md transition-colors ${
                activeModal === 'PLANO'
                  ? 'bg-[#f2cb38] text-[#141824]'
                  : 'bg-[#f1f3f8]/95 hover:bg-white text-[#1e2433]'
              }`}
            >
              Plano de jogo
            </button>

            <button
              type="button"
              onClick={() => {
                sound.playTap();
                setActiveModal(activeModal === 'CONFIG' ? 'NONE' : 'CONFIG');
              }}
              aria-pressed={activeModal === 'CONFIG'}
              className={`min-h-[42px] sm:min-h-[46px] rounded px-1.5 sm:px-3 text-[11px] sm:text-sm font-bold whitespace-nowrap truncate cursor-pointer shadow-md transition-colors ${
                activeModal === 'CONFIG'
                  ? 'bg-[#f2cb38] text-[#141824]'
                  : 'bg-[#f1f3f8]/95 hover:bg-white text-[#1e2433]'
              }`}
            >
              <span className="sm:hidden">Configurações</span>
              <span className="hidden sm:inline">Configurações gerais</span>
            </button>
          </div>

          {/* Subtle Bottom Legend */}
          <div className="flex items-center justify-between gap-3 text-[11px] text-indigo-100/85 px-1">
            <div className="flex items-center gap-3 sm:gap-5">
              <button
                type="button"
                onClick={() => {
                  sound.playBack();
                  setStep('SELECT_TEAMS');
                }}
                className="inline-flex items-center gap-1 hover:text-white cursor-pointer font-semibold"
              >
                <ArrowLeft className="w-3.5 h-3.5 text-rose-300" />
                <span>Voltar aos times</span>
              </button>
              <span className="hidden sm:inline text-white/30">|</span>
              <span className="hidden sm:inline">
                {STADIUM_STYLE_LABELS[stadiumStyle]} · {TIME_OF_DAY_LABELS[timeOfDay]} ·{' '}
                {weather === 'CLEAR' ? 'Tempo Firme' : WEATHER_LABELS[weather]}
              </span>
            </div>

            <span className="tabular-nums truncate text-indigo-200/80">
              {DIFFICULTY_LABELS[difficulty]} · {duration === 120 ? '2 min' : duration === 240 ? '4 min' : '5 min'} ·{' '}
              {KIT_VARIANT_LABELS[homeKitVariant]} × {KIT_VARIANT_LABELS[awayKitVariant]}
            </span>
          </div>
        </div>
      </footer>

      {/* ==================== MODAL OVERLAYS FOR PRE-MATCH SETTINGS ==================== */}
      {activeModal !== 'NONE' && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-black/68 p-3 sm:p-6"
          onClick={() => {
            sound.playBack();
            setActiveModal('NONE');
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[86vh] overflow-y-auto rounded-2xl border border-white/15 bg-[#170e38] p-4 sm:p-5 text-white shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-2.5">
              <h3 className="font-display text-xl sm:text-2xl font-bold text-[#f2cb38]">
                {activeModal === 'UNIFORME' && 'Selecionar Uniformes'}
                {activeModal === 'ESTADIO' && 'Estádio e Condições Climáticas'}
                {activeModal === 'PLANO' && 'Plano de Jogo · Formação 4-3-3'}
                {activeModal === 'CONFIG' && 'Configurações Gerais da Partida'}
              </h3>
              <button
                type="button"
                onClick={() => {
                  sound.playConfirm();
                  setActiveModal('NONE');
                }}
                aria-label="Fechar painel"
                className="min-h-[34px] min-w-[34px] rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {activeModal === 'UNIFORME' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <KitSelector
                  team={homeTeam}
                  value={homeKitVariant}
                  onChange={onChangeHomeKit}
                  label={`Em casa · ${homeTeam.shortName}`}
                  number={10}
                  accent="GOLD"
                />
                <KitSelector
                  team={awayTeam}
                  value={awayKitVariant}
                  onChange={onChangeAwayKit}
                  label={`Fora · ${awayTeam.shortName}`}
                  number={9}
                  accent="CYAN"
                />
              </div>
            )}

            {activeModal === 'ESTADIO' && (
              <div className="space-y-4">
                <StadiumPicker value={stadiumStyle} onChange={onChangeStadiumStyle} />
                <AtmospherePicker
                  timeOfDay={timeOfDay}
                  weather={weather}
                  onChangeTimeOfDay={onChangeTimeOfDay}
                  onChangeWeather={onChangeWeather}
                  compact
                />
                <GrassHeightPicker value={grassHeight} onChange={onChangeGrassHeight} />
              </div>
            )}

            {activeModal === 'PLANO' && (
              <div className="space-y-3.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {[
                    { side: 'Em casa', team: homeTeam, accent: 'text-[#f2cb38]' },
                    { side: 'Fora', team: awayTeam, accent: 'text-[#1bd2ec]' },
                  ].map(({ side, team, accent }) => {
                    const stats = getTeamSectorStats(team);
                    return (
                      <div key={team.id + side} className="rounded-xl bg-black/30 border border-white/10 p-3 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <TeamCrest kit={team} size={28} />
                            <div className="min-w-0">
                              <div className={`text-[10px] font-bold uppercase ${accent}`}>{side}</div>
                              <div className="text-sm font-bold truncate">{team.name}</div>
                            </div>
                          </div>
                          <span className="text-xs font-extrabold text-[#f2cb38] tabular-nums">
                            GER {team.rating}
                          </span>
                        </div>
                        <div className="grid grid-cols-3 gap-1.5 text-center text-[11px] tabular-nums">
                          <div className="rounded bg-white/[0.06] py-1">AT {stats.at}</div>
                          <div className="rounded bg-white/[0.06] py-1">MC {stats.mc}</div>
                          <div className="rounded bg-white/[0.06] py-1">ZG {stats.zg}</div>
                        </div>
                        <div className="text-[11px] text-indigo-100/80 leading-relaxed">
                          {team.playerNames.join(' · ')}
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="flex items-center justify-between gap-3 pt-1">
                  <button
                    type="button"
                    onClick={handleSwapSides}
                    className="min-h-[38px] px-3.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <ArrowLeftRight className="w-3.5 h-3.5 text-[#14e0aa]" />
                    <span>Inverter Em casa / Fora</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveModal('NONE')}
                    className="min-h-[38px] px-4 rounded-xl bg-[#f2cb38] text-[#141824] text-xs font-extrabold cursor-pointer"
                  >
                    Confirmar Plano
                  </button>
                </div>
              </div>
            )}

            {activeModal === 'CONFIG' && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="block min-w-0">
                  <span className="block text-xs font-medium text-indigo-200/85 mb-1.5">Dificuldade</span>
                  <select
                    value={difficulty}
                    onChange={(e) => onChangeDifficulty(e.target.value as Difficulty)}
                    className={SELECT_CLASS}
                  >
                    {(['EASY', 'MEDIUM', 'HARD'] as Difficulty[]).map((d) => (
                      <option key={d} value={d} className="bg-[#170e38]">
                        {DIFFICULTY_LABELS[d]}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block min-w-0">
                  <span className="block text-xs font-medium text-indigo-200/85 mb-1.5">Duração</span>
                  <select
                    value={duration}
                    onChange={(e) => onChangeDuration(Number(e.target.value) as MatchDuration)}
                    className={SELECT_CLASS}
                  >
                    {[120, 240, 300].map((sec) => (
                      <option key={sec} value={sec} className="bg-[#170e38]">
                        {sec === 120 ? '2 min' : sec === 240 ? '4 min' : '5 min'}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block min-w-0">
                  <span className="block text-xs font-medium text-indigo-200/85 mb-1.5">Câmera</span>
                  <select
                    value={cameraPreset}
                    onChange={(e) => onChangeCamera(e.target.value as CameraPreset)}
                    className={SELECT_CLASS}
                  >
                    {(['BROADCAST', 'ELEVATED', 'CLOSE', 'PLAYER'] as CameraPreset[]).map((c) => (
                      <option key={c} value={c} className="bg-[#170e38]">
                        {CAMERA_LABELS[c]}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
