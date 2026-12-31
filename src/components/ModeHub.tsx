import { type ReactNode, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  ChevronRight,
  Play,
  RotateCcw,
  Shirt,
  ShoppingBag,
  Shuffle,
  Trophy,
  User,
} from 'lucide-react';
import { AtmospherePicker, KitSelector, StadiumPicker } from './AtmospherePicker';
import { JerseySwatch } from './JerseySwatch';
import { StarPlayerPreview3D } from './StarPlayerPreview3D';
import { TeamCrest } from './TeamCrest';
import {
  applyKitVariant,
  COMPETITIONS,
  getCompetitionById,
  getTeamById,
  getTeamsForCompetition,
  sortStandings,
} from '../game/leagues';
import {
  CAMERA_LABELS,
  type CameraPreset,
  type CompetitionId,
  DIFFICULTY_LABELS,
  type Difficulty,
  getStarBootOption,
  type KitVariant,
  type MasterLeagueSave,
  type MatchDuration,
  type StadiumStyle,
  STAR_BOOT_OPTIONS,
  STAR_HAIR_COLOR_OPTIONS,
  STAR_HAIR_STYLE_OPTIONS,
  STAR_JERSEY_STYLE_LABELS,
  STAR_POSITION_LABELS,
  type StarJerseyStyle,
  type StarPlayerSave,
  type StarPosition,
  type TeamKit,
  TIME_OF_DAY_LABELS,
  type TimeOfDay,
  type TransferTarget,
  WEATHER_LABELS,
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
    <div className="relative h-full w-full overflow-hidden bg-[#1e1146] text-white flex flex-col select-none">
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
      className="min-h-[44px] px-5 sm:px-7 rounded-xl bg-[#f2cb38] hover:bg-[#ffd64a] active:scale-[0.98] text-[#1a0f3d] font-display text-lg sm:text-xl font-extrabold tracking-wide inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer transition-all focus-visible:outline-2 focus-visible:outline-white"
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

/* -------------------------------------------------------------------------- */
/*                               QUICK MATCH HUB                              */
/* -------------------------------------------------------------------------- */

interface QuickMatchHubProps {
  competitionId: CompetitionId;
  homeTeamId: string;
  awayTeamId: string;
  homeKitVariant: KitVariant;
  awayKitVariant: KitVariant;
  timeOfDay: TimeOfDay;
  weather: Weather;
  stadiumStyle: StadiumStyle;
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
  onChangeDifficulty: (d: Difficulty) => void;
  onChangeDuration: (d: MatchDuration) => void;
  onChangeCamera: (c: CameraPreset) => void;
  onStartMatch: () => void;
  onBack: () => void;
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
  onChangeDifficulty,
  onChangeDuration,
  onChangeCamera,
  onStartMatch,
  onBack,
}: QuickMatchHubProps) {
  const teams = useMemo(() => getTeamsForCompetition(competitionId), [competitionId]);
  const homeTeam = getTeamById(homeTeamId);
  const awayTeam = getTeamById(awayTeamId);
  const homePreview = applyKitVariant(homeTeam, homeKitVariant);
  const awayPreview = applyKitVariant(awayTeam, awayKitVariant);
  const [pickingSide, setPickingSide] = useState<'HOME' | 'AWAY'>('HOME');

  const shuffleAway = () => {
    const candidates = teams.filter((t) => t.id !== homeTeamId);
    const picked = candidates[Math.floor(Math.random() * candidates.length)];
    if (picked) onChangeAwayTeam(picked.id);
  };

  return (
    <ModeShell
      title="Partida Rápida"
      onBack={onBack}
      headerMeta={
        <>
          <span>11×11</span>
          <span aria-hidden="true" className="text-indigo-300/40">·</span>
          <span>{teams.length} clubes</span>
        </>
      }
      footerSummary={
        <span className="inline-flex items-center gap-2 truncate">
          <strong className="text-white">{homeTeam.shortName}</strong>
          <span className="text-indigo-300/60">×</span>
          <strong className="text-white">{awayTeam.shortName}</strong>
          <span aria-hidden="true" className="text-indigo-300/40 hidden sm:inline">·</span>
          <span className="hidden sm:inline">
            {TIME_OF_DAY_LABELS[timeOfDay]} · {weather === 'CLEAR' ? 'Firme' : WEATHER_LABELS[weather]}
          </span>
          <span aria-hidden="true" className="text-indigo-300/40 hidden sm:inline">·</span>
          <span className="hidden sm:inline">{DIFFICULTY_LABELS[difficulty]}</span>
        </span>
      }
      footerAction={
        <PrimaryButton
          onClick={onStartMatch}
          icon={<Play className="w-5 h-5 fill-current shrink-0" />}
          label="Iniciar Partida"
        />
      }
    >
      {/* Left: Confronto & Seleção de Clubes */}
      <section className={`${PANEL_CLASS} md:col-span-6 gap-3`}>
        <PanelHeading
          title="Seleção de clubes"
          aside={
            <button
              type="button"
              onClick={shuffleAway}
              className="min-h-[32px] px-2.5 rounded-lg text-xs font-medium text-indigo-200 hover:text-white hover:bg-white/10 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
            >
              <Shuffle className="w-3.5 h-3.5 shrink-0" />
              <span>Sortear rival</span>
            </button>
          }
        />

        {/* Side switcher (Mandante vs Visitante) */}
        <div className="shrink-0 grid grid-cols-[1fr_auto_1fr] items-center gap-2">
          <button
            type="button"
            onClick={() => setPickingSide('HOME')}
            aria-pressed={pickingSide === 'HOME'}
            className={`min-h-[64px] rounded-xl px-3 py-2 flex items-center gap-2.5 cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-white ${
              pickingSide === 'HOME'
                ? 'bg-[#f2cb38]/16 ring-2 ring-[#f2cb38]'
                : 'bg-black/22 hover:bg-white/[0.08]'
            }`}
          >
            <JerseySwatch kit={homePreview} size={32} number={10} className="shrink-0" />
            <div className="min-w-0 text-left">
              <div className="text-[11px] font-medium text-indigo-200/75 leading-tight">
                Mandante · <span className="text-[#f2cb38] font-bold tabular-nums">{homeTeam.rating}</span>
              </div>
              <div className="font-display text-base font-bold text-white truncate leading-tight">
                {homeTeam.name}
              </div>
            </div>
          </button>

          <span className="font-display text-base font-bold text-indigo-300/60 px-1">VS</span>

          <button
            type="button"
            onClick={() => setPickingSide('AWAY')}
            aria-pressed={pickingSide === 'AWAY'}
            className={`min-h-[64px] rounded-xl px-3 py-2 flex items-center justify-end gap-2.5 cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-white ${
              pickingSide === 'AWAY'
                ? 'bg-[#1bd2ec]/16 ring-2 ring-[#1bd2ec]'
                : 'bg-black/22 hover:bg-white/[0.08]'
            }`}
          >
            <div className="min-w-0 text-right">
              <div className="text-[11px] font-medium text-indigo-200/75 leading-tight">
                <span className="text-[#1bd2ec] font-bold tabular-nums">{awayTeam.rating}</span> · Visitante
              </div>
              <div className="font-display text-base font-bold text-white truncate leading-tight">
                {awayTeam.name}
              </div>
            </div>
            <JerseySwatch kit={awayPreview} size={32} number={9} className="shrink-0" />
          </button>
        </div>

        {/* League selector */}
        <label className="block shrink-0">
          <span className="sr-only">Selecionar liga ou competição</span>
          <select
            value={competitionId}
            onChange={(e) => onChangeCompetition(e.target.value as CompetitionId)}
            className={SELECT_CLASS}
          >
            {COMPETITIONS.map((c) => (
              <option key={c.id} value={c.id} className="bg-[#190f3d]">
                {c.name} ({getTeamsForCompetition(c.id).length} clubes)
              </option>
            ))}
          </select>
        </label>

        <ClubGrid
          teams={teams}
          selectedId={pickingSide === 'HOME' ? homeTeamId : awayTeamId}
          onSelect={(id) => (pickingSide === 'HOME' ? onChangeHomeTeam(id) : onChangeAwayTeam(id))}
          accent={pickingSide === 'HOME' ? 'GOLD' : 'CYAN'}
        />
      </section>

      {/* Right: Uniformes, Estádio & Regras da Partida */}
      <section className={`${PANEL_CLASS} md:col-span-6 overflow-y-auto gap-4`}>
        <div>
          <PanelHeading title="Uniformes" />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <KitSelector
              team={homeTeam}
              value={homeKitVariant}
              onChange={onChangeHomeKit}
              label={`Mandante · ${homeTeam.shortName}`}
              number={10}
              accent="GOLD"
            />
            <KitSelector
              team={awayTeam}
              value={awayKitVariant}
              onChange={onChangeAwayKit}
              label={`Visitante · ${awayTeam.shortName}`}
              number={9}
              accent="CYAN"
            />
          </div>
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
/*                                   CUP HUB                                  */
/* -------------------------------------------------------------------------- */

interface CupHubProps {
  competitionId: CompetitionId;
  homeTeamId: string;
  kitVariant: KitVariant;
  timeOfDay: TimeOfDay;
  weather: Weather;
  stadiumStyle: StadiumStyle;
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
  onChangeDifficulty,
  onChangeDuration,
  onChangeCamera,
  onStartCup,
  onBack,
}: CupHubProps) {
  const teams = useMemo(() => getTeamsForCompetition(competitionId), [competitionId]);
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
      {/* Left: Competição, Caminho da Taça & Clubes */}
      <section className={`${PANEL_CLASS} md:col-span-6 gap-3`}>
        <PanelHeading title="Escolha seu clube" />

        <label className="block shrink-0">
          <span className="sr-only">Selecionar competição</span>
          <select
            value={competitionId}
            onChange={(e) => onChangeCompetition(e.target.value as CompetitionId)}
            className={SELECT_CLASS}
          >
            {COMPETITIONS.map((c) => (
              <option key={c.id} value={c.id} className="bg-[#190f3d]">
                {c.name} ({getTeamsForCompetition(c.id).length} clubes)
              </option>
            ))}
          </select>
        </label>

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
/*                              MASTER LEAGUE HUB                             */
/* -------------------------------------------------------------------------- */

interface MasterLeagueHubProps {
  save: MasterLeagueSave;
  timeOfDay: TimeOfDay;
  weather: Weather;
  stadiumStyle: StadiumStyle;
  onChangeTimeOfDay: (v: TimeOfDay) => void;
  onChangeWeather: (v: Weather) => void;
  onChangeStadiumStyle: (v: StadiumStyle) => void;
  onChangeKit: (v: KitVariant) => void;
  onPlayNext: () => void;
  onBuyTransfer: (target: TransferTarget) => void;
  onNextSeason: () => void;
  onResetLeague: () => void;
  onBack: () => void;
}

export function MasterLeagueHub({
  save,
  timeOfDay,
  weather,
  stadiumStyle,
  onChangeTimeOfDay,
  onChangeWeather,
  onChangeStadiumStyle,
  onChangeKit,
  onPlayNext,
  onBuyTransfer,
  onNextSeason,
  onResetLeague,
  onBack,
}: MasterLeagueHubProps) {
  const [tab, setTab] = useState<'TABLE' | 'MARKET'>('TABLE');
  const comp = getCompetitionById(save.leagueId);
  const myTeam = getTeamById(save.teamId);
  const sorted = sortStandings(save.standings);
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
  const effectiveRating = Math.min(99, myTeam.rating + save.teamBonusRating);

  return (
    <ModeShell
      title="Master League"
      onBack={onBack}
      headerMeta={
        <>
          <span className="hidden sm:inline">{comp.name}</span>
          <span aria-hidden="true" className="text-indigo-300/40 hidden sm:inline">·</span>
          <span>Temp. {save.season}</span>
          <span aria-hidden="true" className="text-indigo-300/40">·</span>
          <span className="font-semibold text-[#14e0aa]">€ {save.budget}M</span>
          {save.titles > 0 && (
            <>
              <span aria-hidden="true" className="text-indigo-300/40">·</span>
              <span className="inline-flex items-center gap-1 font-semibold text-[#f2cb38]">
                <Trophy className="w-3.5 h-3.5 shrink-0" />
                {save.titles}
              </span>
            </>
          )}
        </>
      }
      footerSummary={
        <div className="flex items-center gap-3 min-w-0">
          <span className="truncate">
            {seasonFinished
              ? `Fim da temporada · ${myRank}º lugar`
              : `Rodada ${Math.min(save.round + 1, totalRounds)}/${totalRounds} · ${isHomeFixture ? 'Em casa' : 'Fora'}`}
          </span>
          <span aria-hidden="true" className="text-indigo-300/40 hidden sm:inline">·</span>
          <button
            type="button"
            onClick={onResetLeague}
            className="hidden sm:inline text-xs text-indigo-300/75 hover:text-rose-300 whitespace-nowrap cursor-pointer transition-colors"
          >
            Trocar clube ou reiniciar
          </button>
        </div>
      }
      footerAction={
        !seasonFinished && opponentTeam ? (
          <PrimaryButton
            onClick={onPlayNext}
            icon={<Play className="w-5 h-5 fill-current shrink-0" />}
            label={`Jogar Rodada ${save.round + 1}`}
          />
        ) : (
          <PrimaryButton
            onClick={onNextSeason}
            icon={<RotateCcw className="w-4 h-4 shrink-0" />}
            label={`Temporada ${save.season + 1}`}
          />
        )
      }
    >
      {/* Left (wider): Tabela / Mercado */}
      <section className={`${PANEL_CLASS} md:col-span-7 gap-3 overflow-hidden`}>
        <div className="shrink-0 grid grid-cols-2 gap-1 p-1 rounded-xl bg-black/25">
          <button
            type="button"
            onClick={() => setTab('TABLE')}
            aria-pressed={tab === 'TABLE'}
            className={`min-h-[38px] rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-white ${
              tab === 'TABLE'
                ? 'bg-white text-[#1a0f3d]'
                : 'text-indigo-200/80 hover:text-white hover:bg-white/[0.08]'
            }`}
          >
            <Trophy className="w-3.5 h-3.5 shrink-0" />
            <span>Classificação</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('MARKET')}
            aria-pressed={tab === 'MARKET'}
            className={`min-h-[38px] rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-white ${
              tab === 'MARKET'
                ? 'bg-[#f2cb38] text-[#1a0f3d]'
                : 'text-indigo-200/80 hover:text-white hover:bg-white/[0.08]'
            }`}
          >
            <ShoppingBag className="w-3.5 h-3.5 shrink-0" />
            <span>Mercado da bola</span>
          </button>
        </div>

        <div className="flex-1 min-h-[160px] overflow-y-auto pr-1">
          {tab === 'TABLE' ? (
            <table className="w-full text-xs tabular-nums">
              <thead className="sticky top-0 bg-[#190f3d] text-indigo-200/75 border-b border-white/10">
                <tr>
                  <th className="py-2 px-1.5 text-left font-medium w-7">#</th>
                  <th className="py-2 px-1.5 text-left font-medium">Clube</th>
                  <th className="py-2 px-1.5 text-center font-bold text-white">P</th>
                  <th className="py-2 px-1.5 text-center font-medium">J</th>
                  <th className="py-2 px-1.5 text-center font-medium">V</th>
                  <th className="py-2 px-1.5 text-center font-medium">E</th>
                  <th className="py-2 px-1.5 text-center font-medium">D</th>
                  <th className="py-2 px-1.5 text-right font-medium">SG</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.07]">
                {sorted.map((row, idx) => {
                  const team = getTeamById(row.teamId);
                  const isMine = row.teamId === save.teamId;
                  const gd = row.gf - row.ga;
                  return (
                    <tr
                      key={row.teamId}
                      className={
                        isMine ? 'bg-[#f2cb38]/14 text-white font-semibold' : 'text-indigo-100/90'
                      }
                    >
                      <td className="py-2 px-1.5 text-indigo-200/65">{idx + 1}</td>
                      <td className="py-2 px-1.5">
                        <div className="flex items-center gap-2 min-w-0">
                          <TeamCrest kit={team} size={20} />
                          <span className="truncate">{team.name}</span>
                        </div>
                      </td>
                      <td className="py-2 px-1.5 text-center font-extrabold text-white">
                        {row.points}
                      </td>
                      <td className="py-2 px-1.5 text-center">{row.played}</td>
                      <td className="py-2 px-1.5 text-center">{row.won}</td>
                      <td className="py-2 px-1.5 text-center">{row.drawn}</td>
                      <td className="py-2 px-1.5 text-center">{row.lost}</td>
                      <td className="py-2 px-1.5 text-right">{gd > 0 ? `+${gd}` : gd}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ) : (
            <div className="divide-y divide-white/[0.08]">
              {save.transfers.map((tr) => {
                const canAfford = save.budget >= tr.price && !tr.bought;
                return (
                  <div
                    key={tr.id}
                    className="flex items-center justify-between gap-3 py-2.5 px-1"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-white truncate">{tr.name}</div>
                      <div className="text-xs text-indigo-200/75 tabular-nums">
                        {tr.role} · +{tr.ratingBoost} força · € {tr.price}M
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={!canAfford}
                      onClick={() => onBuyTransfer(tr)}
                      className={`min-h-[38px] px-3.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-white ${
                        tr.bought
                          ? 'bg-[#14e0aa]/18 text-[#14e0aa] cursor-default'
                          : canAfford
                            ? 'bg-[#f2cb38] text-[#1a0f3d] hover:bg-[#ffd64a] cursor-pointer'
                            : 'bg-white/[0.06] text-indigo-200/45 cursor-not-allowed'
                      }`}
                    >
                      {tr.bought ? 'Contratado' : 'Comprar'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Right: Clube, Próximo Confronto, Uniforme & Estádio */}
      <section className={`${PANEL_CLASS} md:col-span-5 overflow-y-auto gap-4`}>
        <div className="flex items-center gap-3.5 min-w-0">
          <TeamCrest kit={myTeam} size={44} />
          <div className="min-w-0">
            <h2 className="font-display text-2xl font-bold leading-tight text-white truncate">
              {myTeam.name}
            </h2>
            <p className="text-xs text-indigo-200/80 tabular-nums truncate">
              {myRank}º lugar · Força <strong className="text-[#f2cb38]">{effectiveRating}</strong>
              {save.teamBonusRating > 0 && (
                <span className="text-[#14e0aa]"> (+{save.teamBonusRating})</span>
              )}
            </p>
          </div>
        </div>

        <div className="border-t border-white/10 pt-3.5">
          {!seasonFinished && opponentTeam ? (
            <>
              <PanelHeading
                title="Próximo confronto"
                aside={
                  <span className="text-xs text-indigo-200/75">
                    {isHomeFixture ? 'Em casa' : 'Fora'}
                  </span>
                }
              />
              <div className="rounded-xl bg-black/22 px-4 py-3 flex items-center justify-around gap-3">
                <div className="flex flex-col items-center gap-1 min-w-0">
                  <TeamCrest kit={isHomeFixture ? myTeam : opponentTeam} size={36} />
                  <span className="font-display text-sm font-bold text-white truncate max-w-[96px]">
                    {(isHomeFixture ? myTeam : opponentTeam).shortName}
                  </span>
                </div>
                <span className="font-display text-lg font-bold text-indigo-300/60">VS</span>
                <div className="flex flex-col items-center gap-1 min-w-0">
                  <TeamCrest kit={isHomeFixture ? opponentTeam : myTeam} size={36} />
                  <span className="font-display text-sm font-bold text-white truncate max-w-[96px]">
                    {(isHomeFixture ? opponentTeam : myTeam).shortName}
                  </span>
                </div>
              </div>
            </>
          ) : (
            <div className="rounded-xl bg-black/25 px-4 py-4 text-center space-y-1.5">
              <Trophy
                className={`w-7 h-7 mx-auto ${
                  leaderId === save.teamId ? 'text-[#f2cb38]' : 'text-indigo-200/60'
                }`}
              />
              <h3 className="font-display text-xl font-bold text-white">
                {leaderId === save.teamId ? 'Campeão da Liga!' : `Fim da temporada (${myRank}º)`}
              </h3>
            </div>
          )}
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
        </div>

        <button
          type="button"
          onClick={onResetLeague}
          className="sm:hidden self-start text-xs text-indigo-300/80 hover:text-rose-300 cursor-pointer"
        >
          Trocar clube ou reiniciar temporada
        </button>
      </section>
    </ModeShell>
  );
}

/* -------------------------------------------------------------------------- */
/*                               STAR CAREER HUB                              */
/* -------------------------------------------------------------------------- */

interface StarCareerHubProps {
  star: StarPlayerSave;
  timeOfDay: TimeOfDay;
  weather: Weather;
  stadiumStyle: StadiumStyle;
  onChangeTimeOfDay: (v: TimeOfDay) => void;
  onChangeWeather: (v: Weather) => void;
  onChangeStadiumStyle: (v: StadiumStyle) => void;
  onUpdateStar: (next: StarPlayerSave) => void;
  onPlayMatch: () => void;
  onBack: () => void;
}

export function StarCareerHub({
  star,
  timeOfDay,
  weather,
  stadiumStyle,
  onChangeTimeOfDay,
  onChangeWeather,
  onChangeStadiumStyle,
  onUpdateStar,
  onPlayMatch,
  onBack,
}: StarCareerHubProps) {
  const [rightTab, setRightTab] = useState<'APPEARANCE' | 'CAREER'>('APPEARANCE');
  const leagueTeams = getTeamsForCompetition(star.leagueId);
  const myTeam = getTeamById(star.teamId);
  const kitVariant: KitVariant = star.kitVariant ?? 'HOME';
  const previewKit = useMemo(() => applyKitVariant(myTeam, kitVariant), [myTeam, kitVariant]);
  const hairStyle = star.hairStyle ?? 0;
  const hairColor = star.hairColor ?? STAR_HAIR_COLOR_OPTIONS[0].hex;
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

  const upgradeStat = (key: 'speedBonus' | 'shotBonus' | 'staminaBonus') => {
    if (availablePoints <= 0) return;
    const current = star[key];
    if (current >= 10) return;
    onUpdateStar({
      ...star,
      [key]: current + 1,
      overall: Math.min(99, star.overall + 1),
    });
  };

  return (
    <ModeShell
      title="Rumo ao Estrelato"
      onBack={onBack}
      headerMeta={
        <>
          <span>Nível {star.level}</span>
          <span aria-hidden="true" className="text-indigo-300/40">·</span>
          <span className="font-semibold text-[#f2cb38]">GER {star.overall}</span>
        </>
      }
      footerSummary={
        <span className="inline-flex items-center gap-2 truncate">
          <strong className="text-white">
            #{star.number} {star.name || 'Craque'}
          </strong>
          <span aria-hidden="true" className="text-indigo-300/40">·</span>
          <span>{myTeam.shortName}</span>
          <span aria-hidden="true" className="text-indigo-300/40 hidden sm:inline">·</span>
          <span className="hidden sm:inline">Câmera em 3ª pessoa</span>
        </span>
      }
      footerAction={
        <PrimaryButton
          onClick={onPlayMatch}
          icon={<Play className="w-5 h-5 fill-current shrink-0" />}
          label="Entrar em Campo"
        />
      }
    >
      {/* Left: Identidade do Jogador & Escolha do Clube */}
      <section className={`${PANEL_CLASS} md:col-span-6 gap-3`}>
        <PanelHeading title="Identidade do jogador" />

        <div className="shrink-0 flex items-end gap-3">
          <div className="w-11 h-11 rounded-xl bg-[#f2cb38]/18 flex items-center justify-center shrink-0">
            <User className="w-5 h-5 text-[#f2cb38]" />
          </div>
          <div className="flex-1 min-w-0 grid grid-cols-4 gap-2.5">
            <label className="col-span-3 block min-w-0">
              <span className="block text-xs font-medium text-indigo-200/80 mb-1">
                Nome na camisa
              </span>
              <input
                type="text"
                maxLength={14}
                value={star.name}
                onChange={(e) => onUpdateStar({ ...star, name: e.target.value })}
                className="w-full min-h-[40px] rounded-xl bg-black/30 border border-white/12 px-3 text-sm font-semibold text-white outline-none focus:border-[#f2cb38]"
              />
            </label>
            <label className="col-span-1 block min-w-0">
              <span className="block text-xs font-medium text-indigo-200/80 mb-1">Número</span>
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
                className="w-full min-h-[40px] rounded-xl bg-black/30 border border-white/12 px-2 text-sm font-bold text-center text-white outline-none focus:border-[#f2cb38] tabular-nums"
              />
            </label>
          </div>
        </div>

        <div className="shrink-0 grid grid-cols-2 gap-2.5">
          <label className="block min-w-0">
            <span className="block text-xs font-medium text-indigo-200/80 mb-1">Posição</span>
            <select
              value={star.position}
              onChange={(e) => onUpdateStar({ ...star, position: e.target.value as StarPosition })}
              className={SELECT_CLASS}
            >
              {(Object.keys(STAR_POSITION_LABELS) as StarPosition[]).map((pos) => (
                <option key={pos} value={pos} className="bg-[#190f3d]">
                  {STAR_POSITION_LABELS[pos]}
                </option>
              ))}
            </select>
          </label>

          <label className="block min-w-0">
            <span className="block text-xs font-medium text-indigo-200/80 mb-1">Liga</span>
            <select
              value={star.leagueId}
              onChange={(e) => {
                const nextLeague = e.target.value as CompetitionId;
                const teams = getTeamsForCompetition(nextLeague);
                onUpdateStar({
                  ...star,
                  leagueId: nextLeague,
                  teamId: teams[0]?.id ?? star.teamId,
                });
              }}
              className={SELECT_CLASS}
            >
              {COMPETITIONS.map((c) => (
                <option key={c.id} value={c.id} className="bg-[#190f3d]">
                  {c.name}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="border-t border-white/10 pt-3 flex-1 min-h-0 flex flex-col">
          <PanelHeading
            title="Clube atual"
            aside={<span className="text-xs text-[#f2cb38] font-medium">{myTeam.name}</span>}
          />
          <ClubGrid
            teams={leagueTeams}
            selectedId={star.teamId}
            onSelect={(id) => onUpdateStar({ ...star, teamId: id })}
            accent="GOLD"
          />
        </div>
      </section>

      {/* Right: Editar Boneco (3D) & Carreira / Estádio */}
      <section className={`${PANEL_CLASS} md:col-span-6 gap-3 overflow-hidden`}>
        <div className="shrink-0 grid grid-cols-2 gap-1 p-1 rounded-xl bg-black/25">
          <button
            type="button"
            onClick={() => setRightTab('APPEARANCE')}
            aria-pressed={rightTab === 'APPEARANCE'}
            className={`min-h-[38px] rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-white ${
              rightTab === 'APPEARANCE'
                ? 'bg-white text-[#1a0f3d]'
                : 'text-indigo-200/80 hover:text-white hover:bg-white/[0.08]'
            }`}
          >
            <Shirt className="w-3.5 h-3.5 shrink-0" />
            <span>Editar boneco</span>
          </button>
          <button
            type="button"
            onClick={() => setRightTab('CAREER')}
            aria-pressed={rightTab === 'CAREER'}
            className={`min-h-[38px] rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-white ${
              rightTab === 'CAREER'
                ? 'bg-white text-[#1a0f3d]'
                : 'text-indigo-200/80 hover:text-white hover:bg-white/[0.08]'
            }`}
          >
            <Trophy className="w-3.5 h-3.5 shrink-0" />
            <span>
              Carreira e estádio
              {availablePoints > 0 ? ` (+${availablePoints})` : ''}
            </span>
          </button>
        </div>

        {rightTab === 'APPEARANCE' ? (
          <div className="md:flex-1 md:min-h-0 md:overflow-y-auto md:pr-1 space-y-3.5">
            <StarPlayerPreview3D
              kit={previewKit}
              name={star.name}
              number={star.number}
              hairStyle={hairStyle}
              hairColor={hairColor}
              jerseyStyle={jerseyStyle}
              bootColor={activeBoot.color}
            />

            {/* Cabelo */}
            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <span className="text-xs font-medium text-indigo-200/80">Cabelo</span>
                <span className="text-xs font-semibold text-[#f2cb38]">{activeHairLabel}</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
                {STAR_HAIR_STYLE_OPTIONS.map((style) => {
                  const active = hairStyle === style.id;
                  return (
                    <button
                      key={style.id}
                      type="button"
                      onClick={() => onUpdateStar({ ...star, hairStyle: style.id })}
                      aria-pressed={active}
                      className={`min-h-[36px] rounded-lg px-2 py-1 text-[11px] font-semibold truncate cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-white ${
                        active
                          ? 'bg-[#f2cb38] text-[#1a0f3d]'
                          : 'bg-black/25 text-indigo-100/85 hover:bg-white/10 hover:text-white'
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
                <span className="text-xs font-medium text-indigo-200/80">Cor do cabelo</span>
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
                      onClick={() => onUpdateStar({ ...star, hairColor: opt.hex })}
                      className={`min-h-[40px] rounded-xl flex items-center justify-center cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-white ${
                        active
                          ? 'bg-[#f2cb38]/20 ring-2 ring-[#f2cb38]'
                          : 'bg-black/25 hover:bg-white/10'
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

            {/* Estilo de camisa */}
            <div className="border-t border-white/10 pt-3">
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <span className="text-xs font-medium text-indigo-200/80">Estilo de camisa</span>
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
                      onClick={() => onUpdateStar({ ...star, jerseyStyle: style })}
                      aria-pressed={active}
                      className={`min-h-[40px] rounded-xl px-2.5 text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-white ${
                        active
                          ? 'bg-[#f2cb38] text-[#1a0f3d]'
                          : 'bg-black/25 text-indigo-100/85 hover:bg-white/10 hover:text-white'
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
                <span className="text-xs font-medium text-indigo-200/80">Chuteira</span>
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
                      onClick={() => onUpdateStar({ ...star, bootColor: boot.color })}
                      className={`min-h-[42px] rounded-xl flex flex-col items-center justify-center gap-0.5 p-1.5 cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-white ${
                        active
                          ? 'bg-[#f2cb38]/20 ring-2 ring-[#f2cb38]'
                          : 'bg-black/25 hover:bg-white/10'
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
          </div>
        ) : (
          <div className="md:flex-1 md:min-h-0 md:overflow-y-auto md:pr-1 space-y-4">
            <div>
              <PanelHeading
                title="Resumo da carreira"
                aside={
                  <span className="text-xs text-indigo-200/75 tabular-nums">
                    {star.xp}/{xpForNext} XP
                  </span>
                }
              />
              <div className="grid grid-cols-4 gap-2 tabular-nums mb-3">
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
            </div>

            <div className="border-t border-white/10 pt-3.5">
              <PanelHeading
                title="Atributos"
                aside={
                  <span
                    className={`text-xs font-semibold tabular-nums ${
                      availablePoints > 0 ? 'text-[#14e0aa]' : 'text-indigo-200/70'
                    }`}
                  >
                    {availablePoints} {availablePoints === 1 ? 'ponto livre' : 'pontos livres'}
                  </span>
                }
              />
              <div className="space-y-2">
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
            </div>

            <div className="border-t border-white/10 pt-3.5">
              <KitSelector
                team={myTeam}
                value={kitVariant}
                onChange={(next) => onUpdateStar({ ...star, kitVariant: next })}
                label="Uniforme"
                number={star.number}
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
              <p className="mt-2.5 text-xs text-indigo-200/70">
                Sem a bola, toque em Passe (ou K) para pedir o passe dos companheiros.
              </p>
            </div>
          </div>
        )}
      </section>
    </ModeShell>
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
    <div className="rounded-xl bg-black/22 py-2 px-1 text-center">
      <div
        className={`font-display text-2xl font-bold leading-none ${
          accent ? 'text-[#f2cb38]' : 'text-white'
        }`}
      >
        {value}
      </div>
      <div className="mt-1 text-[11px] text-indigo-200/75">{label}</div>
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
          <span className="tabular-nums text-indigo-200/75">+{level}/10</span>
        </div>
        <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
          <div style={{ width: `${level * 10}%` }} className="h-full bg-[#14e0aa]" />
        </div>
      </div>
      <button
        type="button"
        disabled={!canUpgrade}
        onClick={onUpgrade}
        className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-0.5 shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-white ${
          canUpgrade
            ? 'bg-[#f2cb38] text-[#1a0f3d] hover:bg-[#ffd64a] cursor-pointer'
            : 'bg-white/[0.06] text-indigo-200/40 cursor-not-allowed'
        }`}
      >
        <ArrowUpRight className="w-3.5 h-3.5" />
        <span>+1</span>
      </button>
    </div>
  );
}
