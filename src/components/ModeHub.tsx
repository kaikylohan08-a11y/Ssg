import { type ReactNode, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ChevronRight,
  Flag,
  Play,
  Shield,
  Shirt,
  Trophy,
} from 'lucide-react';
import { AtmospherePicker, GrassHeightPicker, KitSelector, StadiumPicker } from './AtmospherePicker';
export { MasterLeagueHub } from './MasterLeagueHub';
export { QuickMatchHub } from './QuickMatchHub';
export { StarCareerHub } from './StarCareerHub';
import { TeamCrest } from './TeamCrest';
import {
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
  DIFFICULTY_LABELS,
  type Difficulty,
  type KitVariant,
  type MatchDuration,
  type GrassHeight,
  type StadiumStyle,
  type TeamKit,
  type TimeOfDay,
  TRAINING_DRILL_OPTIONS,
  type TrainingDrillKind,
  type Weather,
} from '../game/types';

/* -------------------------------------------------------------------------- */
/*                          SHARED DESIGN SYSTEM SHELL                        */
/* -------------------------------------------------------------------------- */

const SELECT_CLASS =
  'w-full min-h-[40px] rounded-xl bg-black/30 border border-white/12 px-3 text-xs font-semibold text-white outline-none transition-colors hover:border-white/25 focus:border-[#f2cb38] cursor-pointer';

const PANEL_CLASS =
  'flex flex-col min-h-0 rounded-2xl border border-white/10 bg-[#190f3d]/84 p-3.5 sm:p-5';

interface ModeShellProps {
  title: string;
  headerMeta?: ReactNode;
  footerSummary: ReactNode;
  footerAction: ReactNode;
  onBack: () => void;
  children: ReactNode;
}

/** Shared layout shell matching the deep indigo arena & curved accent ribbons of TitleMenu */
function ModeShell({
  title,
  headerMeta,
  footerSummary,
  footerAction,
  onBack,
  children,
}: ModeShellProps) {
  return (
    <div className="animate-menu-enter relative h-full w-full overflow-hidden bg-[#1e1146] text-white flex flex-col select-none">
      {/* Subtle echo of TitleMenu's sweeping arena backdrop */}
      <svg
        viewBox="0 0 1440 810"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 h-full w-full z-0"
      >
        <defs>
          <radialGradient id="modeHubBg" cx="50%" cy="38%" r="72%">
            <stop offset="0%" stopColor="#2a1a66" />
            <stop offset="65%" stopColor="#20124b" />
            <stop offset="100%" stopColor="#160c36" />
          </radialGradient>
        </defs>
        <rect width="1440" height="810" fill="url(#modeHubBg)" />

        {/* Quiet corner accent ribbons echoing the home screen */}
        <path
          d="M -60 540 C 80 640 160 730 210 850 L 115 850 C 70 740 0 675 -60 620 Z"
          fill="#14e0aa"
          opacity="0.16"
        />
        <path
          d="M -60 620 C 40 695 100 765 135 850 L 70 850 C 35 775 -10 725 -60 685 Z"
          fill="#1bd2ec"
          opacity="0.18"
        />
        <path
          d="M 1500 220 C 1340 140 1245 55 1190 -40 L 1285 -40 C 1335 45 1410 115 1500 165 Z"
          fill="#e2485c"
          opacity="0.16"
        />
        <path
          d="M 1500 135 C 1390 70 1320 15 1275 -40 L 1350 -40 C 1390 10 1440 50 1500 88 Z"
          fill="#f2cb38"
          opacity="0.18"
        />
      </svg>

      {/* Standardized 1-row Top Header */}
      <header className="relative z-10 shrink-0 border-b border-white/10 bg-[#150c33]/88 px-3 sm:px-6 pt-safe">
        <div className="max-w-6xl mx-auto h-11 sm:h-12 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onBack}
              className="min-h-[38px] px-3 rounded-xl bg-white/[0.08] hover:bg-white/[0.15] text-xs font-semibold text-white inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-white"
            >
              <ArrowLeft className="w-4 h-4 shrink-0" />
              <span>Menu</span>
            </button>
            <span className="h-4 w-px bg-white/15 shrink-0" aria-hidden="true" />
            <h1 className="font-display text-xl sm:text-2xl font-bold italic tracking-wide text-white whitespace-nowrap truncate">
              {title}
            </h1>
          </div>

          {headerMeta && (
            <div className="flex items-center gap-2 text-xs text-indigo-200/90 tabular-nums shrink-0 whitespace-nowrap">
              {headerMeta}
            </div>
          )}
        </div>
      </header>

      {/* Standardized 2-Column Workspace */}
      <main className="relative z-10 flex-1 min-h-0 overflow-y-auto md:overflow-hidden px-3 sm:px-6 py-3 sm:py-4">
        <div className="max-w-6xl w-full md:h-full mx-auto grid grid-cols-1 md:grid-cols-12 gap-3.5 sm:gap-4 items-stretch">
          {children}
        </div>
      </main>

      {/* Standardized Bottom Primary Action Bar */}
      <footer className="relative z-10 shrink-0 border-t border-white/10 bg-[#140b30]/92 px-3 sm:px-6 py-2.5 pb-safe">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-3">
          <div className="min-w-0 text-xs text-indigo-200/85 truncate tabular-nums">
            {footerSummary}
          </div>
          <div className="shrink-0">{footerAction}</div>
        </div>
      </footer>
    </div>
  );
}

function PanelHeading({ title, aside }: { title: string; aside?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 mb-2.5 shrink-0">
      <h2 className="text-sm font-semibold text-white tracking-tight whitespace-nowrap">
        {title}
      </h2>
      {aside && <div className="shrink-0">{aside}</div>}
    </div>
  );
}

function PrimaryButton({
  onClick,
  icon,
  label,
}: {
  onClick: () => void;
  icon: ReactNode;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="btn-shine min-h-[44px] px-5 sm:px-7 rounded-xl bg-[#f2cb38] hover:bg-[#ffd64a] hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.95] text-[#1a0f3d] font-display text-lg sm:text-xl font-extrabold tracking-wide inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer shadow-[0_6px_18px_rgba(242,203,56,0.28)] focus-visible:outline-2 focus-visible:outline-white"
    >
      {icon}
      <span>{label}</span>
    </button>
  );
}

interface ClubGridProps {
  teams: TeamKit[];
  selectedId: string;
  onSelect: (id: string) => void;
  accent?: 'GOLD' | 'CYAN';
}

function ClubGrid({ teams, selectedId, onSelect, accent = 'GOLD' }: ClubGridProps) {
  const activeRing =
    accent === 'CYAN'
      ? 'bg-[#1bd2ec]/18 ring-2 ring-[#1bd2ec] text-white'
      : 'bg-[#f2cb38]/18 ring-2 ring-[#f2cb38] text-white';
  const ratingColor = accent === 'CYAN' ? 'text-[#1bd2ec]' : 'text-[#f2cb38]';

  return (
    <div className="flex-1 min-h-[120px] overflow-y-auto grid grid-cols-2 sm:grid-cols-3 gap-2 pr-1 content-start">
      {teams.map((t) => {
        const selected = t.id === selectedId;
        return (
          <button
            key={t.id}
            type="button"
            onClick={() => onSelect(t.id)}
            aria-pressed={selected}
            className={`min-h-[48px] flex items-center gap-2 rounded-xl px-2.5 py-2 text-left cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-white ${
              selected
                ? activeRing
                : 'bg-black/22 text-indigo-100 hover:bg-white/[0.09]'
            }`}
          >
            <TeamCrest kit={t} size={24} />
            <div className="min-w-0 flex-1">
              <div className="text-xs font-bold truncate leading-tight">{t.shortName}</div>
              <div className="text-[11px] text-indigo-200/70 truncate leading-tight mt-0.5">
                {t.name}
              </div>
            </div>
            <span
              className={`text-[11px] font-bold tabular-nums shrink-0 ${
                selected ? ratingColor : 'text-indigo-200/55'
              }`}
            >
              {t.rating}
            </span>
          </button>
        );
      })}
    </div>
  );
}

interface MatchOptionsRowProps {
  difficulty: Difficulty;
  duration: MatchDuration;
  cameraPreset: CameraPreset;
  onChangeDifficulty: (d: Difficulty) => void;
  onChangeDuration: (d: MatchDuration) => void;
  onChangeCamera: (c: CameraPreset) => void;
}

function MatchOptionsRow({
  difficulty,
  duration,
  cameraPreset,
  onChangeDifficulty,
  onChangeDuration,
  onChangeCamera,
}: MatchOptionsRowProps) {
  return (
    <div className="grid grid-cols-3 gap-2.5">
      <label className="block min-w-0">
        <span className="block text-xs font-medium text-indigo-200/80 mb-1.5">Dificuldade</span>
        <select
          value={difficulty}
          onChange={(e) => onChangeDifficulty(e.target.value as Difficulty)}
          className={SELECT_CLASS}
        >
          {(['EASY', 'MEDIUM', 'HARD'] as Difficulty[]).map((d) => (
            <option key={d} value={d} className="bg-[#190f3d]">
              {DIFFICULTY_LABELS[d]}
            </option>
          ))}
        </select>
      </label>

      <label className="block min-w-0">
        <span className="block text-xs font-medium text-indigo-200/80 mb-1.5">Tempo</span>
        <select
          value={duration}
          onChange={(e) => onChangeDuration(Number(e.target.value) as MatchDuration)}
          className={SELECT_CLASS}
        >
          {[120, 240, 300].map((sec) => (
            <option key={sec} value={sec} className="bg-[#190f3d]">
              {sec === 120 ? '2 min' : sec === 240 ? '4 min' : '5 min'}
            </option>
          ))}
        </select>
      </label>

      <label className="block min-w-0">
        <span className="block text-xs font-medium text-indigo-200/80 mb-1.5">Câmera</span>
        <select
          value={cameraPreset}
          onChange={(e) => onChangeCamera(e.target.value as CameraPreset)}
          className={SELECT_CLASS}
        >
          {(['BROADCAST', 'ELEVATED', 'CLOSE', 'PLAYER'] as CameraPreset[]).map((c) => (
            <option key={c} value={c} className="bg-[#190f3d]">
              {CAMERA_LABELS[c]}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}

const CLUB_COMPETITIONS = COMPETITIONS.filter((c) => c.id !== 'selecoes');

type NationalConfedFilter = 'ALL' | 'CONMEBOL' | 'UEFA' | 'CAF' | 'CONCACAF_AFC';

function filterNationalTeamsByConfed(teams: TeamKit[], confed: NationalConfedFilter): TeamKit[] {
  if (confed === 'ALL') return teams;
  if (confed === 'CONMEBOL') return teams.filter((t) => t.city === 'América do Sul');
  if (confed === 'UEFA') return teams.filter((t) => t.city === 'Europa');
  if (confed === 'CAF') return teams.filter((t) => t.city === 'África');
  return teams.filter(
    (t) =>
      t.city === 'América do Norte' ||
      t.city === 'América Central' ||
      t.city === 'Ásia' ||
      t.city === 'Oceania'
  );
}

interface CompetitionScopeTabsProps {
  isNational: boolean;
  onSelectClubTab: () => void;
  onSelectNationalTab: () => void;
}

function CompetitionScopeTabs({
  isNational,
  onSelectClubTab,
  onSelectNationalTab,
}: CompetitionScopeTabsProps) {
  return (
    <div className="shrink-0 grid grid-cols-2 gap-1 p-1 rounded-xl bg-black/28">
      <button
        type="button"
        onClick={onSelectClubTab}
        aria-pressed={!isNational}
        className={`min-h-[36px] rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-white ${
          !isNational
            ? 'bg-white text-[#1a0f3d]'
            : 'text-indigo-200/80 hover:text-white hover:bg-white/[0.08]'
        }`}
      >
        <Shield className="w-3.5 h-3.5 shrink-0" />
        <span>Clubes</span>
      </button>
      <button
        type="button"
        onClick={onSelectNationalTab}
        aria-pressed={isNational}
        className={`min-h-[36px] rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-white ${
          isNational
            ? 'bg-[#f2cb38] text-[#1a0f3d]'
            : 'text-indigo-200/80 hover:text-white hover:bg-white/[0.08]'
        }`}
      >
        <Flag className="w-3.5 h-3.5 shrink-0" />
        <span>Seleções (50)</span>
      </button>
    </div>
  );
}

/* QuickMatchHub is now dedicated in ./QuickMatchHub.tsx */

/* -------------------------------------------------------------------------- */
/*                                   CUP HUB                                  */
/* -------------------------------------------------------------------------- */

interface CupHubProps {
  competitionId: CompetitionId;
  homeTeamId: string;
  kitVariant: KitVariant;
  timeOfDay: TimeOfDay;
  weather: Weather;
  stadiumStyle: StadiumStyle;
  grassHeight: GrassHeight;
  difficulty: Difficulty;
  duration: MatchDuration;
  cameraPreset: CameraPreset;
  cupsWon: number;
  onChangeCompetition: (id: CompetitionId) => void;
  onChangeHomeTeam: (id: string) => void;
  onChangeKit: (v: KitVariant) => void;
  onChangeTimeOfDay: (v: TimeOfDay) => void;
  onChangeWeather: (v: Weather) => void;
  onChangeStadiumStyle: (v: StadiumStyle) => void;
  onChangeGrassHeight: (v: GrassHeight) => void;
  onChangeDifficulty: (d: Difficulty) => void;
  onChangeDuration: (d: MatchDuration) => void;
  onChangeCamera: (c: CameraPreset) => void;
  onStartCup: () => void;
  onBack: () => void;
}

export function CupHub({
  competitionId,
  homeTeamId,
  kitVariant,
  timeOfDay,
  weather,
  stadiumStyle,
  grassHeight,
  difficulty,
  duration,
  cameraPreset,
  cupsWon,
  onChangeCompetition,
  onChangeHomeTeam,
  onChangeKit,
  onChangeTimeOfDay,
  onChangeWeather,
  onChangeStadiumStyle,
  onChangeGrassHeight,
  onChangeDifficulty,
  onChangeDuration,
  onChangeCamera,
  onStartCup,
  onBack,
}: CupHubProps) {
  const allCompTeams = useMemo(() => getTeamsForCompetition(competitionId), [competitionId]);
  const isNational = competitionId === 'selecoes';
  const [confedFilter, setConfedFilter] = useState<NationalConfedFilter>('ALL');
  const [lastClubComp, setLastClubComp] = useState<CompetitionId>(() =>
    competitionId === 'selecoes' ? 'brasileiro' : competitionId
  );
  const teams = useMemo(
    () => (isNational ? filterNationalTeamsByConfed(allCompTeams, confedFilter) : allCompTeams),
    [allCompTeams, confedFilter, isNational]
  );
  const comp = getCompetitionById(competitionId);
  const myTeam = getTeamById(homeTeamId);

  return (
    <ModeShell
      title="Copa"
      onBack={onBack}
      headerMeta={
        <span className="inline-flex items-center gap-1.5 font-semibold text-[#f2cb38]">
          <Trophy className="w-4 h-4 shrink-0" />
          <span>
            {cupsWon} {cupsWon === 1 ? 'taça' : 'taças'}
          </span>
        </span>
      }
      footerSummary={
        <span className="inline-flex items-center gap-2 truncate">
          <strong className="text-white">{myTeam.name}</strong>
          <span aria-hidden="true" className="text-indigo-300/40">·</span>
          <span>{comp.name}</span>
          <span aria-hidden="true" className="text-indigo-300/40 hidden sm:inline">·</span>
          <span className="hidden sm:inline">Mata-mata em 3 jogos</span>
        </span>
      }
      footerAction={
        <PrimaryButton
          onClick={onStartCup}
          icon={<Trophy className="w-5 h-5 shrink-0" />}
          label="Iniciar Copa"
        />
      }
    >
      {/* Left: Competição, Caminho da Taça & Clubes / Seleções */}
      <section className={`${PANEL_CLASS} md:col-span-6 gap-3`}>
        <PanelHeading title={isNational ? 'Escolha sua seleção' : 'Escolha seu clube'} />

        <CompetitionScopeTabs
          isNational={isNational}
          onSelectClubTab={() => {
            if (isNational) onChangeCompetition(lastClubComp);
          }}
          onSelectNationalTab={() => {
            if (!isNational) {
              setLastClubComp(competitionId);
              onChangeCompetition('selecoes');
            }
          }}
        />

        {isNational ? (
          <label className="block shrink-0">
            <span className="sr-only">Filtrar seleções por continente</span>
            <select
              value={confedFilter}
              onChange={(e) => setConfedFilter(e.target.value as NationalConfedFilter)}
              className={SELECT_CLASS}
            >
              <option value="ALL" className="bg-[#190f3d]">
                Todas as Seleções ({allCompTeams.length} seleções)
              </option>
              <option value="CONMEBOL" className="bg-[#190f3d]">
                América do Sul — CONMEBOL
              </option>
              <option value="UEFA" className="bg-[#190f3d]">
                Europa — UEFA
              </option>
              <option value="CAF" className="bg-[#190f3d]">
                África — CAF
              </option>
              <option value="CONCACAF_AFC" className="bg-[#190f3d]">
                Am. Norte, Ásia e Oceania
              </option>
            </select>
          </label>
        ) : (
          <label className="block shrink-0">
            <span className="sr-only">Selecionar competição</span>
            <select
              value={competitionId}
              onChange={(e) => {
                const nextId = e.target.value as CompetitionId;
                setLastClubComp(nextId);
                onChangeCompetition(nextId);
              }}
              className={SELECT_CLASS}
            >
              {CLUB_COMPETITIONS.map((c) => (
                <option key={c.id} value={c.id} className="bg-[#190f3d]">
                  {c.name} ({getTeamsForCompetition(c.id).length} clubes)
                </option>
              ))}
            </select>
          </label>
        )}

        {/* Clean unboxed bracket flow */}
        <div className="shrink-0 flex items-center justify-between gap-2 rounded-xl bg-black/22 px-3 py-2.5">
          <div className="flex-1 text-center">
            <div className="text-[11px] text-indigo-200/70">1ª fase</div>
            <div className="font-display text-sm sm:text-base font-bold text-white leading-tight">
              Quartas
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-indigo-300/45 shrink-0" aria-hidden="true" />
          <div className="flex-1 text-center">
            <div className="text-[11px] text-indigo-200/70">2ª fase</div>
            <div className="font-display text-sm sm:text-base font-bold text-white leading-tight">
              Semifinal
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-indigo-300/45 shrink-0" aria-hidden="true" />
          <div className="flex-1 text-center">
            <div className="text-[11px] text-[#f2cb38]/85">Decisão</div>
            <div className="font-display text-sm sm:text-base font-bold text-[#f2cb38] leading-tight">
              Final
            </div>
          </div>
        </div>

        <ClubGrid teams={teams} selectedId={homeTeamId} onSelect={onChangeHomeTeam} accent="GOLD" />
      </section>

      {/* Right: Clube selecionado, Uniforme, Estádio & Configurações */}
      <section className={`${PANEL_CLASS} md:col-span-6 overflow-y-auto gap-4`}>
        <div className="flex items-center gap-3.5">
          <TeamCrest kit={myTeam} size={46} />
          <div className="min-w-0">
            <div className="text-xs text-indigo-200/75 truncate">
              {comp.name} · Força{' '}
              <strong className="text-[#f2cb38] tabular-nums">{myTeam.rating}</strong>
            </div>
            <h2 className="font-display text-2xl font-bold text-white leading-tight truncate">
              {myTeam.name}
            </h2>
          </div>
        </div>

        <div className="border-t border-white/10 pt-3.5">
          <KitSelector
            team={myTeam}
            value={kitVariant}
            onChange={onChangeKit}
            label="Uniforme do clube"
            number={10}
            accent="GOLD"
          />
        </div>

        <div className="border-t border-white/10 pt-3.5">
          <PanelHeading title="Estádio e clima" />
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

        <div className="border-t border-white/10 pt-3.5">
          <PanelHeading title="Configurações da partida" />
          <MatchOptionsRow
            difficulty={difficulty}
            duration={duration}
            cameraPreset={cameraPreset}
            onChangeDifficulty={onChangeDifficulty}
            onChangeDuration={onChangeDuration}
            onChangeCamera={onChangeCamera}
          />
        </div>
      </section>
    </ModeShell>
  );
}

/* -------------------------------------------------------------------------- */
/*                                TRAINING HUB                                */
/* -------------------------------------------------------------------------- */

interface TrainingHubProps {
  drill: TrainingDrillKind;
  competitionId: CompetitionId;
  homeTeamId: string;
  awayTeamId: string;
  homeKitVariant: KitVariant;
  awayKitVariant: KitVariant;
  timeOfDay: TimeOfDay;
  weather: Weather;
  difficulty: Difficulty;
  cameraPreset: CameraPreset;
  onChangeDrill: (drill: TrainingDrillKind) => void;
  onChangeCompetition: (compId: CompetitionId) => void;
  onChangeHomeTeam: (teamId: string) => void;
  onChangeAwayTeam: (teamId: string) => void;
  onChangeHomeKit: (v: KitVariant) => void;
  onChangeAwayKit: (v: KitVariant) => void;
  onChangeTimeOfDay: (v: TimeOfDay) => void;
  onChangeWeather: (v: Weather) => void;
  onChangeDifficulty: (d: Difficulty) => void;
  onChangeCamera: (c: CameraPreset) => void;
  onStartTraining: () => void;
  onBack: () => void;
}

export function TrainingHub({
  drill,
  competitionId,
  homeTeamId,
  awayTeamId,
  homeKitVariant,
  awayKitVariant,
  timeOfDay,
  weather,
  difficulty,
  cameraPreset,
  onChangeDrill,
  onChangeCompetition,
  onChangeHomeTeam,
  onChangeAwayTeam,
  onChangeHomeKit,
  onChangeAwayKit,
  onChangeTimeOfDay,
  onChangeWeather,
  onChangeDifficulty,
  onChangeCamera,
  onStartTraining,
  onBack,
}: TrainingHubProps) {
  const drillInfo =
    TRAINING_DRILL_OPTIONS.find((d) => d.id === drill) ?? TRAINING_DRILL_OPTIONS[0];
  const compTeams = useMemo(() => getTeamsForCompetition(competitionId), [competitionId]);
  const homeTeam = getTeamById(homeTeamId);
  const awayTeam = getTeamById(awayTeamId);
  const homePreview = applyKitVariant(homeTeam, homeKitVariant);
  const awayPreview = applyKitVariant(awayTeam, awayKitVariant);

  return (
    <ModeShell
      title="Treinamento · CT"
      onBack={onBack}
      headerMeta={
        <>
          <span>{drillInfo.shortLabel}</span>
          <span aria-hidden="true" className="text-indigo-300/40">·</span>
          <span>Tempo Livre</span>
        </>
      }
      footerSummary={
        <span className="inline-flex items-center gap-2 truncate">
          <strong className="text-[#f2cb38]">{drillInfo.title}</strong>
          <span aria-hidden="true" className="text-indigo-300/40 hidden sm:inline">·</span>
          <span className="text-white hidden sm:inline">
            {drillInfo.needsOpponent ? `${homeTeam.shortName} × ${awayTeam.shortName}` : homeTeam.shortName}
          </span>
        </span>
      }
      footerAction={
        <PrimaryButton
          onClick={onStartTraining}
          icon={<Play className="w-4 h-4 fill-current" />}
          label="Iniciar Treino"
        />
      }
    >
      {/* Left: Drill selector */}
      <section className={`${PANEL_CLASS} md:col-span-5`}>
        <PanelHeading title="Modalidade de Treino" />
        <div className="grid grid-cols-1 gap-2 overflow-y-auto pr-1">
          {TRAINING_DRILL_OPTIONS.map((opt) => {
            const active = opt.id === drill;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChangeDrill(opt.id)}
                className={`text-left rounded-xl border px-3 py-2.5 transition-all cursor-pointer ${
                  active
                    ? 'border-[#f2cb38] bg-[#f2cb38]/14 shadow-[0_0_0_1px_rgba(242,203,56,0.3)]'
                    : 'border-white/10 bg-black/22 hover:border-white/25 hover:bg-white/[0.06]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className={`font-display text-lg font-bold leading-none ${active ? 'text-[#f2cb38]' : 'text-white'}`}>
                    {opt.title}
                  </span>
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-indigo-200/70">
                    {opt.needsOpponent ? 'Com rival' : 'Solo'}
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-indigo-200/80 leading-snug">
                  {opt.subtitle}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Right: Team(s) & Environment */}
      <section className={`${PANEL_CLASS} md:col-span-7 gap-3 overflow-y-auto`}>
        <PanelHeading title="Clubes & Ajustes" />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="rounded-xl border border-white/10 bg-black/22 p-3 space-y-2">
            <div className="flex items-center gap-2">
              <TeamCrest kit={homePreview} size={28} />
              <div className="min-w-0">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-indigo-200/70">
                  Seu Time
                </div>
                <div className="text-xs font-bold text-white truncate">{homeTeam.name}</div>
              </div>
            </div>
            <select
              value={competitionId}
              onChange={(e) => onChangeCompetition(e.target.value as CompetitionId)}
              className={SELECT_CLASS}
              aria-label="Liga"
            >
              {COMPETITIONS.map((c) => (
                <option key={c.id} value={c.id} className="bg-[#150c33]">
                  {c.name}
                </option>
              ))}
            </select>
            <select
              value={homeTeamId}
              onChange={(e) => onChangeHomeTeam(e.target.value)}
              className={SELECT_CLASS}
              aria-label="Seu time"
            >
              {compTeams.map((t) => (
                <option key={t.id} value={t.id} className="bg-[#150c33]">
                  {t.name} ({t.rating})
                </option>
              ))}
            </select>
            <KitSelector
              team={homeTeam}
              value={homeKitVariant}
              onChange={onChangeHomeKit}
              label={`Seu time · ${homeTeam.shortName}`}
              number={10}
              accent="GOLD"
            />
          </div>

          {drillInfo.needsOpponent ? (
            <div className="rounded-xl border border-white/10 bg-black/22 p-3 space-y-2">
              <div className="flex items-center gap-2">
                <TeamCrest kit={awayPreview} size={28} />
                <div className="min-w-0">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-indigo-200/70">
                    Adversário
                  </div>
                  <div className="text-xs font-bold text-white truncate">{awayTeam.name}</div>
                </div>
              </div>
              <select
                value={awayTeamId}
                onChange={(e) => onChangeAwayTeam(e.target.value)}
                className={SELECT_CLASS}
                aria-label="Time adversário"
              >
                {compTeams
                  .filter((t) => t.id !== homeTeamId)
                  .map((t) => (
                    <option key={t.id} value={t.id} className="bg-[#150c33]">
                      {t.name} ({t.rating})
                    </option>
                  ))}
              </select>
              <KitSelector
                team={awayTeam}
                value={awayKitVariant}
                onChange={onChangeAwayKit}
                label={`Rival · ${awayTeam.shortName}`}
                number={9}
                accent="CYAN"
              />
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-white/15 bg-black/15 p-4 flex flex-col items-center justify-center text-center">
              <Shirt className="w-7 h-7 text-[#14e0aa]/80 mb-1.5" />
              <div className="text-xs font-semibold text-white">Sem adversário</div>
              <p className="mt-1 text-[11px] text-indigo-200/70">
                Campo aberto no CT para treinar dribles, passes, cavadinha e chutes colocados.
              </p>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <span className="block text-[11px] font-semibold text-indigo-200/80">Dificuldade da IA</span>
            <select
              value={difficulty}
              onChange={(e) => onChangeDifficulty(e.target.value as Difficulty)}
              className={SELECT_CLASS}
            >
              {(['EASY', 'MEDIUM', 'HARD'] as Difficulty[]).map((d) => (
                <option key={d} value={d} className="bg-[#150c33]">
                  {DIFFICULTY_LABELS[d]}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <span className="block text-[11px] font-semibold text-indigo-200/80">Câmera</span>
            <select
              value={cameraPreset}
              onChange={(e) => onChangeCamera(e.target.value as CameraPreset)}
              className={SELECT_CLASS}
            >
              {(['BROADCAST', 'ELEVATED', 'CLOSE', 'PLAYER'] as CameraPreset[]).map((c) => (
                <option key={c} value={c} className="bg-[#150c33]">
                  {CAMERA_LABELS[c]}
                </option>
              ))}
            </select>
          </div>
        </div>

        <AtmospherePicker
          timeOfDay={timeOfDay}
          weather={weather}
          onChangeTimeOfDay={onChangeTimeOfDay}
          onChangeWeather={onChangeWeather}
        />
      </section>
    </ModeShell>
  );
}

