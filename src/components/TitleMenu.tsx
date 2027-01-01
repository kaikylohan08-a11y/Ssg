import { useState } from 'react';
import {
  CloudRain,
  CloudSun,
  Moon,
  SlidersHorizontal,
  Snowflake,
  Sun,
  Sunset,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import heroStrikerImg from '../assets/images/menu_hero_striker_1798679721762.jpg';
import { sound } from '../game/audio';
import { ALL_TEAMS } from '../game/leagues';
import {
  type GameMode,
  GRAPHICS_LABELS,
  type GraphicsQuality,
  type PlayerRecord,
  type StarPlayerSave,
  TIME_OF_DAY_LABELS,
  type TimeOfDay,
  WEATHER_LABELS,
  type Weather,
} from '../game/types';
import { PWAInstallButton } from './PWAInstallButton';

interface TitleMenuProps {
  record: PlayerRecord;
  starSave: StarPlayerSave;
  hasMasterSave: boolean;
  masterSeason?: number;
  timeOfDay: TimeOfDay;
  weather: Weather;
  graphicsQuality: GraphicsQuality;
  muted: boolean;
  onOpenMode: (mode: GameMode) => void;
  onCycleAtmosphere: () => void;
  onCycleGraphics: () => void;
  onToggleMute: () => void;
}

type FocusKey =
  | 'QUICK'
  | 'CUP'
  | 'TRAINING'
  | 'MASTER'
  | 'STAR'
  | 'WEATHER'
  | 'AUDIO'
  | 'RECORD'
  | 'GRAPHICS';

function SoccerBallEmblem({ active }: { active: boolean }) {
  return (
    <svg
      viewBox="0 0 48 48"
      className={`w-10 h-10 sm:w-12 sm:h-12 transition-all ${
        active ? 'text-white drop-shadow-[0_2px_10px_rgba(255,255,255,0.45)]' : 'text-[#8e85bd]'
      }`}
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      aria-hidden="true"
    >
      <circle
        cx="24"
        cy="24"
        r="19"
        fill={active ? 'rgba(255,255,255,0.96)' : 'rgba(142,133,189,0.12)'}
        stroke="currentColor"
      />
      <polygon
        points="24,15 31.5,20.5 28.5,29.5 19.5,29.5 16.5,20.5"
        fill={active ? '#241754' : 'currentColor'}
        stroke={active ? '#241754' : 'none'}
      />
      <line x1="24" y1="15" x2="24" y2="5.5" stroke={active ? '#241754' : 'currentColor'} />
      <line x1="31.5" y1="20.5" x2="41.5" y2="17.5" stroke={active ? '#241754' : 'currentColor'} />
      <line x1="28.5" y1="29.5" x2="35" y2="39" stroke={active ? '#241754' : 'currentColor'} />
      <line x1="19.5" y1="29.5" x2="13" y2="39" stroke={active ? '#241754' : 'currentColor'} />
      <line x1="16.5" y1="20.5" x2="6.5" y2="17.5" stroke={active ? '#241754' : 'currentColor'} />
    </svg>
  );
}

function MasterLeagueEmblem({ active }: { active: boolean }) {
  return (
    <svg
      viewBox="0 0 48 48"
      className={`w-10 h-10 sm:w-12 sm:h-12 transition-all ${
        active ? 'text-white drop-shadow-[0_2px_10px_rgba(255,255,255,0.45)]' : 'text-[#8e85bd]'
      }`}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      aria-hidden="true"
    >
      <path d="M10 10h28v13c0 9-6.2 15-14 18-7.8-3-14-9-14-18V10z" />
      <text
        x="24"
        y="27"
        textAnchor="middle"
        fill="currentColor"
        stroke="none"
        className="font-display text-[13px] font-extrabold tracking-tight"
      >
        ML
      </text>
    </svg>
  );
}

function StarCareerEmblem({ active }: { active: boolean }) {
  return (
    <svg
      viewBox="0 0 56 44"
      className={`w-11 h-10 sm:w-14 sm:h-12 transition-all ${
        active ? 'text-white drop-shadow-[0_2px_10px_rgba(255,255,255,0.45)]' : 'text-[#8e85bd]'
      }`}
      fill="none"
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {/* Chuteira (side profile soccer boot) */}
      <path d="M9 14c2.8 1.8 6.4 1.8 9.2 0.2L22 12l10 8.5c5.8 1.6 13.5 3.6 15.8 7.6 1.1 1.9 0.2 3.9-2 3.9H9.5c-1.8 0-2.8-1.4-2.5-3.4L8.6 15.2c0.1-0.6 0.2-1 0.4-1.2z" />
      {/* Travas da chuteira */}
      <path d="M12 32v4M19 32v4M36 32v4M43 32v4" />
      {/* BAL escrito dentro da chuteira */}
      <text
        x="26.5"
        y="27.8"
        textAnchor="middle"
        fill="currentColor"
        stroke="none"
        className="font-display text-[10px] font-extrabold italic tracking-wide"
      >
        BAL
      </text>
    </svg>
  );
}

function RecordEmblem({ active }: { active: boolean }) {
  return (
    <svg
      viewBox="0 0 48 48"
      className={`w-9 h-9 sm:w-11 sm:h-11 transition-all ${
        active ? 'text-white drop-shadow-[0_2px_10px_rgba(255,255,255,0.45)]' : 'text-[#8e85bd]'
      }`}
      fill="none"
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="10" y="9" width="28" height="31" rx="3" />
      <path d="M18 9V6h12v3" />
      <path d="M16 30l5-5 4 3 7-8" />
      <path d="M27 20h5v5" />
    </svg>
  );
}

function TrainingConeEmblem({ active }: { active: boolean }) {
  return (
    <svg
      viewBox="0 0 48 48"
      className={`w-9 h-9 sm:w-11 sm:h-11 transition-all ${
        active ? 'text-white drop-shadow-[0_2px_10px_rgba(255,255,255,0.45)]' : 'text-[#8e85bd]'
      }`}
      fill="none"
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {/* Weighted base */}
      <path
        d="M8 39h32l-2.5-4.5h-27L8 39z"
        fill={active ? 'rgba(249,115,22,0.28)' : 'rgba(142,133,189,0.12)'}
      />
      {/* Traffic cone body */}
      <path
        d="M14 34.5L21 9.5a1.6 1.6 0 0 1 1.54-1.15h2.92A1.6 1.6 0 0 1 27 9.5l7 25"
        fill={active ? 'rgba(249,115,22,0.24)' : 'none'}
      />
      {/* Reflective training stripes */}
      <path d="M18.6 18h10.8" />
      <path d="M16.4 26h15.2" />
    </svg>
  );
}

export function TitleMenu({
  record,
  starSave,
  hasMasterSave,
  masterSeason = 1,
  timeOfDay,
  weather,
  graphicsQuality,
  muted,
  onOpenMode,
  onCycleAtmosphere,
  onCycleGraphics,
  onToggleMute,
}: TitleMenuProps) {
  const [focused, setFocused] = useState<FocusKey>('QUICK');
  const [heroError, setHeroError] = useState(false);

  const handleFocusTile = (key: FocusKey) => {
    if (focused !== key) {
      sound.unlock();
      sound.playHover();
      setFocused(key);
    }
  };

  const graphicsDesc: Record<GraphicsQuality, string> = {
    ULTRA: 'Ray Tracing completo (reflexos SSR, iluminação global GI e oclusão AO), sombras Ultra-HD, bloom HDR e gramado máximo.',
    HIGH: 'Ray Tracing equilibrado (reflexos SSR, GI e AO), sombras HD, pós-processamento HDR e alta fluidez.',
    MEDIUM: 'Renderização padrão sem Ray Tracing, sombras 1024px e torcida otimizada para maior estabilidade.',
    LOW: 'Máximo FPS para celulares simples: sem sombras, sem pós-processamento e efeitos reduzidos.',
  };

  const infoMap: Record<FocusKey, { title: string; subtitle: string; primaryAction: () => void }> = {
    QUICK: {
      title: 'Partida Rápida',
      subtitle: `Enfrente a máquina em duelos 11×11 com ${ALL_TEAMS.length} clubes, uniformes e clima.`,
      primaryAction: () => onOpenMode('QUICK'),
    },
    CUP: {
      title: 'Copa',
      subtitle: 'Encare o mata-mata eliminatório em 3 fases rumo ao grande troféu.',
      primaryAction: () => onOpenMode('CUP'),
    },
    TRAINING: {
      title: 'Treinamento',
      subtitle:
        'Treine no CT: Livre, 11×11, Pênalti, Falta, Pênalti defendendo e Escanteio dois lados.',
      primaryAction: () => onOpenMode('TRAINING'),
    },
    MASTER: {
      title: 'Master League',
      subtitle: hasMasterSave
        ? `Continue sua Temporada ${masterSeason} com tabela de pontos corridos e mercado.`
        : 'Comande seu clube na liga de pontos corridos, contrate reforços e vença o campeonato.',
      primaryAction: () => onOpenMode('MASTER'),
    },
    STAR: {
      title: 'Rumo ao Estrelato',
      subtitle: `Seu craque GER ${starSave.overall} em campo com câmera exclusiva em 3ª pessoa.`,
      primaryAction: () => onOpenMode('STAR'),
    },
    WEATHER: {
      title: `${TIME_OF_DAY_LABELS[timeOfDay]} · ${WEATHER_LABELS[weather]}`,
      subtitle: 'Toque para alternar entre dia, noite, tempo firme, chuva e neve no estádio.',
      primaryAction: onCycleAtmosphere,
    },
    AUDIO: {
      title: muted ? 'Áudio Desativado' : 'Áudio Ativado',
      subtitle: 'Toque para ligar ou silenciar os efeitos sonoros da partida e torcida.',
      primaryAction: onToggleMute,
    },
    RECORD: {
      title: 'Meu Recorde',
      subtitle: `${record.matchesPlayed} jogos · ${record.wins} vitórias · ${record.goalsFor} gols marcados · ${record.cupsWon} taças conquistadas.`,
      primaryAction: () => onOpenMode('QUICK'),
    },
    GRAPHICS: {
      title: `Gráficos: ${GRAPHICS_LABELS[graphicsQuality]}`,
      subtitle: graphicsDesc[graphicsQuality],
      primaryAction: onCycleGraphics,
    },
  };

  const activeInfo = infoMap[focused];

  const WeatherIcon =
    weather === 'RAIN'
      ? CloudRain
      : weather === 'SNOW'
        ? Snowflake
        : timeOfDay === 'NIGHT'
          ? Moon
          : timeOfDay === 'SUNSET'
            ? Sunset
            : weather === 'CLEAR'
              ? Sun
              : CloudSun;

  return (
    <div className="animate-menu-enter relative h-full w-full overflow-hidden bg-[#12ce9a] text-white select-none flex flex-col">
      {/* Sweeping eFootball/PES-style curved ribbons & deep indigo dome */}
      <svg
        viewBox="0 0 1440 810"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 h-full w-full z-0"
      >
        <defs>
          <linearGradient id="pesOuterBg" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#14e0aa" />
            <stop offset="55%" stopColor="#0ec896" />
            <stop offset="100%" stopColor="#12d9a8" />
          </linearGradient>
          <radialGradient id="pesDome" cx="62%" cy="46%" r="64%">
            <stop offset="0%" stopColor="#26175a" />
            <stop offset="68%" stopColor="#231452" />
            <stop offset="100%" stopColor="#1e1146" />
          </radialGradient>
        </defs>

        {/* Outer bright emerald-mint canvas */}
        <rect width="1440" height="810" fill="url(#pesOuterBg)" />

        {/* Left sweeping accent ribbons */}
        <path
          d="M 220 -40 C -40 160 -70 590 230 850 L 300 850 C 20 600 40 170 300 -40 Z"
          fill="#2d63d4"
        />
        <path
          d="M 248 -40 C -2 165 -26 585 268 850 L 325 850 C 48 600 66 175 325 -40 Z"
          fill="#1bd2ec"
        />
        <path
          d="M 285 -40 C 35 170 15 580 305 850 L 385 850 C 100 595 118 180 385 -40 Z"
          fill="#e2485c"
        />

        {/* Right sweeping accent ribbons */}
        <path
          d="M 1080 850 C 1470 670 1480 230 1200 -40 L 1270 -40 C 1540 240 1530 680 1160 850 Z"
          fill="#5c36c7"
        />
        <path
          d="M 1015 850 C 1410 655 1445 215 1165 -40 L 1220 -40 C 1495 225 1460 665 1085 850 Z"
          fill="#f2cb38"
        />
        <path
          d="M 960 850 C 1360 645 1400 210 1120 -40 L 1185 -40 C 1455 215 1420 655 1045 850 Z"
          fill="#e2485c"
        />

        {/* Main deep royal indigo curved arena dome */}
        <path
          d="M 305 -40 L 1165 -40 C 1470 210 1435 645 1015 850 L 340 850 C 20 600 35 180 305 -40 Z"
          fill="url(#pesDome)"
        />
      </svg>

      {/* Right-side Celebrating Striker Cutout (blended seamlessly into the #231452 indigo dome) */}
      <div
        className="pointer-events-none fixed inset-y-0 right-[-10%] sm:right-[-2%] lg:right-[0%] w-[78%] sm:w-[68%] lg:w-[62%] z-[1] flex items-end justify-end overflow-hidden"
        style={{
          WebkitMaskImage:
            'linear-gradient(to right, transparent 0%, rgba(0,0,0,0.88) 18%, black 34%, black 86%, transparent 100%)',
          maskImage:
            'linear-gradient(to right, transparent 0%, rgba(0,0,0,0.88) 18%, black 34%, black 86%, transparent 100%)',
        }}
      >
        {!heroError ? (
          <img
            src={heroStrikerImg}
            alt="Jogador comemorando gol"
            referrerPolicy="no-referrer"
            onError={() => setHeroError(true)}
            style={{
              WebkitMaskImage:
                'linear-gradient(to bottom, transparent 0%, black 8%, black 76%, transparent 98%)',
              maskImage:
                'linear-gradient(to bottom, transparent 0%, black 8%, black 76%, transparent 98%)',
            }}
            className="h-[92%] sm:h-[98%] w-auto max-w-none object-cover object-top"
          />
        ) : (
          <div className="h-full w-full bg-[radial-gradient(circle_at_60%_45%,rgba(226,72,92,0.28),transparent_60%)]" />
        )}
      </div>

      {/* Subtle left scrim for crisp text legibility on small landscape screens */}
      <div className="pointer-events-none fixed inset-y-0 left-0 w-[62%] sm:w-[50%] z-[2] bg-gradient-to-r from-[#1f1248]/90 via-[#1f1248]/52 to-transparent" />

      {/* Main UI Layer */}
      <div className="relative z-10 flex h-full w-full flex-col justify-between pt-safe">
        {/* Minimal Top Header */}
        <header className="shrink-0 flex items-center justify-between gap-4 px-4 pt-2 sm:px-8 sm:pt-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="font-display text-2xl sm:text-3xl font-extrabold italic tracking-wide text-white whitespace-nowrap shrink-0">
              Golaço! 3D
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton />
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? 'Ativar som' : 'Desativar som'}
              className="btn-shine min-h-[38px] min-w-[38px] flex items-center justify-center rounded-full border border-white/25 bg-[#1a0f3d]/75 text-white hover:bg-white/15 hover:scale-105 focus-visible:outline-2 focus-visible:outline-white cursor-pointer"
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
          </div>
        </header>

        {/* Center-Left Content: Dynamic Mode Title, Subtitle & Two-Row Icon Grid */}
        <main className="my-auto flex flex-col justify-center px-5 sm:px-10 lg:px-14 py-1 sm:py-3 max-w-[540px] sm:max-w-[580px]">
          {/* Active Mode Headline & Description */}
          <div className="min-h-[70px] sm:min-h-[96px]">
            <h1 className="font-display text-3xl sm:text-5xl lg:text-[54px] font-bold tracking-tight text-white leading-[1.02] drop-shadow-[0_2px_10px_rgba(0,0,0,0.35)]">
              {activeInfo.title}
            </h1>
            <p className="mt-1 sm:mt-2 text-xs sm:text-sm font-medium text-indigo-100/95 leading-snug max-w-md drop-shadow-[0_1px_6px_rgba(0,0,0,0.45)]">
              {activeInfo.subtitle}
            </p>
          </div>

          {/* Two-Row PES-style Icon Grid */}
          <div className="mt-3 sm:mt-6 space-y-2.5 sm:space-y-4">
            {/* Row 1: Partida Rápida, Copa, Treinamento, Clima, Áudio */}
            <div className="grid grid-cols-5 gap-1.5 sm:gap-3 max-w-[390px] sm:max-w-[465px]">
              <button
                type="button"
                onMouseEnter={() => handleFocusTile('QUICK')}
                onFocus={() => handleFocusTile('QUICK')}
                onClick={() => {
                  setFocused('QUICK');
                  onOpenMode('QUICK');
                }}
                className={`btn-shine group flex flex-col items-center gap-1 py-1.5 rounded-xl cursor-pointer hover:-translate-y-0.5 active:scale-[0.9] focus-visible:outline-2 focus-visible:outline-white ${
                  focused === 'QUICK' ? 'bg-white/[0.10] ring-1 ring-white/25' : 'hover:bg-white/[0.06]'
                }`}
                aria-label="Abrir Partida Rápida"
              >
                <SoccerBallEmblem active={focused === 'QUICK'} />
                <span
                  className={`text-[10px] sm:text-[11px] font-semibold whitespace-nowrap transition-colors ${
                    focused === 'QUICK' ? 'text-white' : 'text-[#9d94cb] group-hover:text-white'
                  }`}
                >
                  Partida
                </span>
              </button>

              <button
                type="button"
                onMouseEnter={() => handleFocusTile('CUP')}
                onFocus={() => handleFocusTile('CUP')}
                onClick={() => {
                  setFocused('CUP');
                  onOpenMode('CUP');
                }}
                className={`btn-shine group flex flex-col items-center gap-1 py-1.5 rounded-xl cursor-pointer hover:-translate-y-0.5 active:scale-[0.9] focus-visible:outline-2 focus-visible:outline-white ${
                  focused === 'CUP' ? 'bg-white/[0.10] ring-1 ring-white/25' : 'hover:bg-white/[0.06]'
                }`}
                aria-label="Abrir Modo Copa"
              >
                <Trophy
                  strokeWidth={1.9}
                  className={`w-9 h-9 sm:w-11 sm:h-11 transition-all ${
                    focused === 'CUP'
                      ? 'text-white drop-shadow-[0_2px_10px_rgba(255,255,255,0.45)]'
                      : 'text-[#8e85bd] group-hover:text-white'
                  }`}
                />
                <span
                  className={`text-[10px] sm:text-[11px] font-semibold whitespace-nowrap transition-colors ${
                    focused === 'CUP' ? 'text-white' : 'text-[#9d94cb] group-hover:text-white'
                  }`}
                >
                  Copa
                </span>
              </button>

              <button
                type="button"
                onMouseEnter={() => handleFocusTile('TRAINING')}
                onFocus={() => handleFocusTile('TRAINING')}
                onClick={() => {
                  setFocused('TRAINING');
                  onOpenMode('TRAINING');
                }}
                className={`btn-shine group flex flex-col items-center gap-1 py-1.5 rounded-xl cursor-pointer hover:-translate-y-0.5 active:scale-[0.9] focus-visible:outline-2 focus-visible:outline-white ${
                  focused === 'TRAINING' ? 'bg-white/[0.10] ring-1 ring-white/25' : 'hover:bg-white/[0.06]'
                }`}
                aria-label="Abrir Treinamento"
              >
                <TrainingConeEmblem active={focused === 'TRAINING'} />
                <span
                  className={`text-[10px] sm:text-[11px] font-semibold whitespace-nowrap transition-colors ${
                    focused === 'TRAINING' ? 'text-white' : 'text-[#9d94cb] group-hover:text-white'
                  }`}
                >
                  Treino
                </span>
              </button>

              <button
                type="button"
                onMouseEnter={() => handleFocusTile('WEATHER')}
                onFocus={() => handleFocusTile('WEATHER')}
                onClick={() => {
                  setFocused('WEATHER');
                  onCycleAtmosphere();
                }}
                className={`btn-shine group flex flex-col items-center gap-1 py-1.5 rounded-xl cursor-pointer hover:-translate-y-0.5 active:scale-[0.9] focus-visible:outline-2 focus-visible:outline-white ${
                  focused === 'WEATHER' ? 'bg-white/[0.10] ring-1 ring-white/25' : 'hover:bg-white/[0.06]'
                }`}
                aria-label="Alternar clima e período do dia"
              >
                <WeatherIcon
                  strokeWidth={1.9}
                  className={`w-9 h-9 sm:w-11 sm:h-11 transition-all ${
                    focused === 'WEATHER'
                      ? 'text-white drop-shadow-[0_2px_10px_rgba(255,255,255,0.45)]'
                      : 'text-[#8e85bd] group-hover:text-white'
                  }`}
                />
                <span
                  className={`text-[10px] sm:text-[11px] font-semibold whitespace-nowrap transition-colors ${
                    focused === 'WEATHER' ? 'text-white' : 'text-[#9d94cb] group-hover:text-white'
                  }`}
                >
                  Clima
                </span>
              </button>

              <button
                type="button"
                onMouseEnter={() => handleFocusTile('AUDIO')}
                onFocus={() => handleFocusTile('AUDIO')}
                onClick={() => {
                  setFocused('AUDIO');
                  onToggleMute();
                }}
                className={`btn-shine group flex flex-col items-center gap-1 py-1.5 rounded-xl cursor-pointer hover:-translate-y-0.5 active:scale-[0.9] focus-visible:outline-2 focus-visible:outline-white ${
                  focused === 'AUDIO' ? 'bg-white/[0.10] ring-1 ring-white/25' : 'hover:bg-white/[0.06]'
                }`}
                aria-label="Alternar áudio"
              >
                {muted ? (
                  <VolumeX
                    strokeWidth={1.9}
                    className={`w-9 h-9 sm:w-11 sm:h-11 transition-all ${
                      focused === 'AUDIO'
                        ? 'text-white drop-shadow-[0_2px_10px_rgba(255,255,255,0.45)]'
                        : 'text-[#8e85bd] group-hover:text-white'
                    }`}
                  />
                ) : (
                  <Volume2
                    strokeWidth={1.9}
                    className={`w-9 h-9 sm:w-11 sm:h-11 transition-all ${
                      focused === 'AUDIO'
                        ? 'text-white drop-shadow-[0_2px_10px_rgba(255,255,255,0.45)]'
                        : 'text-[#8e85bd] group-hover:text-white'
                    }`}
                  />
                )}
                <span
                  className={`text-[10px] sm:text-[11px] font-semibold whitespace-nowrap transition-colors ${
                    focused === 'AUDIO' ? 'text-white' : 'text-[#9d94cb] group-hover:text-white'
                  }`}
                >
                  Som
                </span>
              </button>
            </div>

            {/* Row 2: Master League (ML), Rumo ao Estrelato (RE), Recorde */}
            <div className="grid grid-cols-4 gap-2 sm:gap-4 max-w-[330px] sm:max-w-[380px]">
              <button
                type="button"
                onMouseEnter={() => handleFocusTile('MASTER')}
                onFocus={() => handleFocusTile('MASTER')}
                onClick={() => {
                  setFocused('MASTER');
                  onOpenMode('MASTER');
                }}
                className={`btn-shine group flex flex-col items-center gap-1 py-1.5 rounded-xl cursor-pointer hover:-translate-y-0.5 active:scale-[0.9] focus-visible:outline-2 focus-visible:outline-white ${
                  focused === 'MASTER' ? 'bg-white/[0.10] ring-1 ring-white/25' : 'hover:bg-white/[0.06]'
                }`}
                aria-label="Abrir Master League"
              >
                <MasterLeagueEmblem active={focused === 'MASTER'} />
                <span
                  className={`text-[10px] sm:text-[11px] font-semibold whitespace-nowrap transition-colors ${
                    focused === 'MASTER' ? 'text-white' : 'text-[#9d94cb] group-hover:text-white'
                  }`}
                >
                  Master
                </span>
              </button>

              <button
                type="button"
                onMouseEnter={() => handleFocusTile('STAR')}
                onFocus={() => handleFocusTile('STAR')}
                onClick={() => {
                  setFocused('STAR');
                  onOpenMode('STAR');
                }}
                className={`btn-shine group flex flex-col items-center gap-1 py-1.5 rounded-xl cursor-pointer hover:-translate-y-0.5 active:scale-[0.9] focus-visible:outline-2 focus-visible:outline-white ${
                  focused === 'STAR' ? 'bg-white/[0.10] ring-1 ring-white/25' : 'hover:bg-white/[0.06]'
                }`}
                aria-label="Abrir Rumo ao Estrelato"
              >
                <StarCareerEmblem active={focused === 'STAR'} />
                <span
                  className={`text-[10px] sm:text-[11px] font-semibold whitespace-nowrap transition-colors ${
                    focused === 'STAR' ? 'text-white' : 'text-[#9d94cb] group-hover:text-white'
                  }`}
                >
                  Rumo
                </span>
              </button>

              <button
                type="button"
                onMouseEnter={() => handleFocusTile('RECORD')}
                onFocus={() => handleFocusTile('RECORD')}
                onClick={() => {
                  sound.unlock();
                  sound.playTap();
                  setFocused('RECORD');
                }}
                className={`btn-shine group flex flex-col items-center gap-1 py-1.5 rounded-xl cursor-pointer hover:-translate-y-0.5 active:scale-[0.9] focus-visible:outline-2 focus-visible:outline-white ${
                  focused === 'RECORD' ? 'bg-white/[0.10] ring-1 ring-white/25' : 'hover:bg-white/[0.06]'
                }`}
                aria-label="Ver meu recorde"
              >
                <RecordEmblem active={focused === 'RECORD'} />
                <span
                  className={`text-[10px] sm:text-[11px] font-semibold whitespace-nowrap transition-colors ${
                    focused === 'RECORD' ? 'text-white' : 'text-[#9d94cb] group-hover:text-white'
                  }`}
                >
                  Recorde
                </span>
              </button>

              <button
                type="button"
                onMouseEnter={() => handleFocusTile('GRAPHICS')}
                onFocus={() => handleFocusTile('GRAPHICS')}
                onClick={() => {
                  setFocused('GRAPHICS');
                  onCycleGraphics();
                }}
                className={`btn-shine group flex flex-col items-center gap-1 py-1.5 rounded-xl cursor-pointer hover:-translate-y-0.5 active:scale-[0.9] focus-visible:outline-2 focus-visible:outline-white ${
                  focused === 'GRAPHICS' ? 'bg-white/[0.10] ring-1 ring-white/25' : 'hover:bg-white/[0.06]'
                }`}
                aria-label={`Gráficos: ${GRAPHICS_LABELS[graphicsQuality]}`}
              >
                <SlidersHorizontal
                  strokeWidth={1.9}
                  className={`w-9 h-9 sm:w-11 sm:h-11 transition-all ${
                    focused === 'GRAPHICS'
                      ? 'text-white drop-shadow-[0_2px_10px_rgba(255,255,255,0.45)]'
                      : 'text-[#8e85bd] group-hover:text-white'
                  }`}
                />
                <span
                  className={`text-[10px] sm:text-[11px] font-semibold whitespace-nowrap transition-colors ${
                    focused === 'GRAPHICS' ? 'text-white' : 'text-[#9d94cb] group-hover:text-white'
                  }`}
                >
                  {GRAPHICS_LABELS[graphicsQuality]}
                </span>
              </button>
            </div>
          </div>
        </main>

        {/* Bottom safe-area spacer without duplicate mode dock */}
        <div className="shrink-0 h-3 sm:h-5 pb-safe" aria-hidden="true" />
      </div>
    </div>
  );
}
