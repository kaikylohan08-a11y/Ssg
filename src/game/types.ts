export type GameScreen =
  | 'TITLE_MENU'
  | 'QUICK_HUB'
  | 'MASTER_HUB'
  | 'STAR_HUB'
  | 'CUP_HUB'
  | 'PLAYING'
  | 'PAUSED'
  | 'REPLAY'
  | 'MATCH_OVER';

export type ReplayCameraMode = 'ORBIT' | 'BROADCAST' | 'BALL' | 'PLAYER';

export interface ReplayStateSnapshot {
  active: boolean;
  playing: boolean;
  speed: number;
  progress: number;
  durationSec: number;
  currentTimeSec: number;
  cameraMode: ReplayCameraMode;
  focusLabel: string;
  frameCount: number;
}

export type GameMode = 'QUICK' | 'MASTER' | 'STAR' | 'CUP';

export type Difficulty = 'EASY' | 'MEDIUM' | 'HARD';

export type MatchDuration = 120 | 240 | 300;

export type TouchMode = 'AUTO' | 'ON' | 'OFF';

export type CameraPreset = 'BROADCAST' | 'ELEVATED' | 'CLOSE' | 'PLAYER';

export type TimeOfDay = 'DAY' | 'NIGHT';

export type GraphicsQuality = 'ULTRA' | 'HIGH' | 'MEDIUM' | 'LOW';

export const GRAPHICS_LABELS: Record<GraphicsQuality, string> = {
  ULTRA: 'Ultra',
  HIGH: 'Alto',
  MEDIUM: 'Médio',
  LOW: 'Baixo',
};

export const TIME_OF_DAY_LABELS: Record<TimeOfDay, string> = {
  DAY: 'Dia',
  NIGHT: 'Noite',
};

export type Weather = 'CLEAR' | 'RAIN' | 'SNOW';

export const WEATHER_LABELS: Record<Weather, string> = {
  CLEAR: 'Tempo Firme',
  RAIN: 'Chuva',
  SNOW: 'Neve',
};

export type StadiumStyle = 'TRAINING' | 'CLASSIC' | 'MEGA';

export const STADIUM_STYLE_LABELS: Record<StadiumStyle, string> = {
  TRAINING: 'CT do Clube',
  CLASSIC: 'Arena Clássica',
  MEGA: 'Mega Estádio',
};

export type KitVariant = 'HOME' | 'AWAY' | 'THIRD';

export const KIT_VARIANT_LABELS: Record<KitVariant, string> = {
  HOME: 'Titular',
  AWAY: 'Reserva',
  THIRD: 'Alternativo',
};

export type TeamSide = 'HOME' | 'AWAY';

export type PlayerRole =
  | 'GK'
  | 'RB'
  | 'RCB'
  | 'LCB'
  | 'LB'
  | 'CDM'
  | 'RCM'
  | 'LCM'
  | 'RW'
  | 'ST'
  | 'LW';

export type StarPosition = 'ST' | 'RW' | 'LW' | 'RCM' | 'CDM' | 'LCB';

export const STAR_POSITION_LABELS: Record<StarPosition, string> = {
  ST: 'Centroavante (ST)',
  RW: 'Ponta Direita (PD)',
  LW: 'Ponta Esquerda (PE)',
  RCM: 'Meia (MC)',
  CDM: 'Volante (VOL)',
  LCB: 'Zagueiro (ZAG)',
};

export type MatchPhase =
  | 'INTRO'
  | 'KICKOFF'
  | 'LIVE'
  | 'GOAL'
  | 'FOUL_CARD'
  | 'OFFSIDE_REPLAY'
  | 'SET_PIECE'
  | 'HALFTIME'
  | 'OVERTIME_INTRO'
  | 'FULLTIME';

export type CompetitionId =
  | 'alemao'
  | 'espanhol'
  | 'ingles'
  | 'italiano'
  | 'portugues'
  | 'holandes'
  | 'brasileiro'
  | 'argentino'
  | 'chileno'
  | 'colombiano'
  | 'equatoriano'
  | 'boliviano'
  | 'libertadores'
  | 'sudamericana'
  | 'champions'
  | 'europa';

export interface TeamKit {
  id: string;
  name: string;
  shortName: string;
  city: string;
  leagueId: CompetitionId;
  rating: number; // 65..95
  primary: string;
  secondary: string;
  stripe: 'SOLID' | 'VERTICAL' | 'SASH' | 'HORIZONTAL';
  shorts: string;
  socks: string;
  gkColor: string;
  numberColor: string;
  // 11 players: GK, RB, RCB, LCB, LB, CDM, RCM, LCM, RW, ST, LW
  playerNames: [string, string, string, string, string, string, string, string, string, string, string];
}

export interface CompetitionInfo {
  id: CompetitionId;
  name: string;
  region: 'EUROPA' | 'AMÉRICA DO SUL' | 'CONTINENTAL';
  type: 'LEAGUE' | 'TOURNAMENT';
  accent: string;
}

export const DIFFICULTY_LABELS: Record<Difficulty, string> = {
  EASY: 'Fácil',
  MEDIUM: 'Médio',
  HARD: 'Difícil',
};

export const CAMERA_LABELS: Record<CameraPreset, string> = {
  BROADCAST: 'TV Lateral',
  ELEVATED: 'Alta',
  CLOSE: 'Próxima',
  PLAYER: 'Jogador',
};

export const CUP_STAGE_NAMES = ['Quartas de Final', 'Semifinal', 'Grande Final'] as const;

export interface GoalLogEntry {
  side: TeamSide;
  scorer: string;
  timeSeconds: number;
  goldenGoal?: boolean;
}

export interface MatchStats {
  homeScore: number;
  awayScore: number;
  homeShots: number;
  awayShots: number;
  homeShotsOnTarget: number;
  awayShotsOnTarget: number;
  homePasses: number;
  awayPasses: number;
  homePossessionTicks: number;
  awayPossessionTicks: number;
  homeFouls: number;
  awayFouls: number;
  homeOffsides: number;
  awayOffsides: number;
  homeYellows: number;
  awayYellows: number;
  homeReds: number;
  awayReds: number;
  goals: GoalLogEntry[];
  starGoals: number;
  starAssists: number;
  starPasses: number;
  starShots: number;
  starRating: number; // 5.0..10.0
}

export interface RadarBlip {
  x: number;
  z: number;
  side: TeamSide;
  isGk: boolean;
  isControlled: boolean;
}

export interface HudSnapshot {
  homeScore: number;
  awayScore: number;
  timeLeft: number;
  elapsed: number;
  half: 1 | 2;
  matchClock: string;
  phase: MatchPhase;
  isOvertime: boolean;
  goalBanner: {
    side: TeamSide;
    scorer: string;
    teamShort: string;
    goldenGoal: boolean;
    celebrationId?: number;
    celebrationName?: string;
  } | null;
  cardBanner: {
    cardType: 'YELLOW' | 'SECOND_YELLOW_RED' | 'RED';
    playerName: string;
    playerNumber: number;
    teamShort: string;
    side: TeamSide;
    isPenalty: boolean;
  } | null;
  offsideBanner: {
    attackerName: string;
    attackerNumber: number;
    teamShort: string;
    side: TeamSide;
    marginMeters: number;
  } | null;
  setPieceKind: 'FREE_KICK' | 'PENALTY' | 'OFFSIDE_KICK' | 'THROW_IN' | 'CORNER' | 'GOAL_KICK' | null;
  setPieceSide: TeamSide | null;
  controlledHasBall: boolean;
  controlledName: string;
  controlledNumber: number;
  stamina: number;
  shotCharge: number;
  chargeKind?: 'SHOT' | 'PASS' | 'LOB' | null;
  isFinesseCharge?: boolean;
  homeKit: TeamKit;
  awayKit: TeamKit;
  muted: boolean;
  phaseHint: string | null;
  webglError: boolean;
  starMode: boolean;
  starRating: number;
  radar: {
    ballX: number;
    ballZ: number;
    players: RadarBlip[];
  };
}

export interface PlayerRecord {
  matchesPlayed: number;
  wins: number;
  draws: number;
  losses: number;
  goalsFor: number;
  goalsAgainst: number;
  cupsWon: number;
  winStreak: number;
  bestStreak: number;
}

export interface SavedPreferences {
  homeTeamId: string;
  selectedCompetitionId: CompetitionId;
  difficulty: Difficulty;
  duration: MatchDuration;
  muted: boolean;
  touchMode: TouchMode;
  cameraPreset: CameraPreset;
  timeOfDay: TimeOfDay;
  weather: Weather;
  homeKitVariant: KitVariant;
  awayKitVariant: KitVariant;
  graphicsQuality: GraphicsQuality;
  stadiumStyle: StadiumStyle;
}

export interface InputState {
  moveX: number; // screen left/right (-1..1)
  moveY: number; // screen up/down (-1..1)
  shootHeld: boolean;
  shootJustPressed: boolean;
  shootJustReleased: boolean;
  passJustPressed: boolean;
  passHeld?: boolean;
  passJustReleased?: boolean;
  lobJustPressed: boolean;
  lobHeld?: boolean;
  lobJustReleased?: boolean;
  sprintHeld: boolean;
  tackleJustPressed: boolean;
}

export interface CupRun {
  competitionId: CompetitionId;
  stage: number;
  opponents: TeamKit[];
  won: boolean;
  eliminated: boolean;
}

export interface StandingRow {
  teamId: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  gf: number;
  ga: number;
  points: number;
}

export interface TransferTarget {
  id: string;
  name: string;
  role: 'ATK' | 'MID' | 'DEF' | 'GK';
  ratingBoost: number;
  price: number; // in millions
  bought?: boolean;
}

export interface MasterLeagueSave {
  leagueId: CompetitionId;
  teamId: string;
  season: number;
  round: number; // 0-based index
  budget: number; // in millions
  teamBonusRating: number;
  standings: StandingRow[];
  fixtures: Array<Array<[string, string]>>; // rounds of [homeId, awayId]
  transfers: TransferTarget[];
  titles: number;
  kitVariant?: KitVariant;
}

export type StarJerseyStyle = 'SHORT' | 'LONG' | 'UNDERSHIRT' | 'TUCKED';

export const STAR_JERSEY_STYLE_LABELS: Record<StarJerseyStyle, string> = {
  SHORT: 'Manga Curta',
  LONG: 'Manga Longa',
  UNDERSHIRT: 'Segunda Pele',
  TUCKED: 'Por Dentro',
};

export const STAR_HAIR_STYLE_OPTIONS: Array<{ id: number; label: string }> = [
  { id: 0, label: 'Degradê Curto' },
  { id: 1, label: 'Risca Lateral' },
  { id: 2, label: 'Crespo Degradê' },
  { id: 3, label: 'Moicano' },
  { id: 4, label: 'Topete' },
  { id: 5, label: 'Coque Samurai' },
  { id: 6, label: 'Médio Ondulado' },
  { id: 7, label: 'Tranças Nagô' },
  { id: 8, label: 'Faixa Atlética' },
  { id: 9, label: 'Raspado' },
];

export const STAR_HAIR_COLOR_OPTIONS: Array<{ hex: string; label: string }> = [
  { hex: '#121114', label: 'Preto' },
  { hex: '#261a14', label: 'Cast. Escuro' },
  { hex: '#4b2f1f', label: 'Castanho' },
  { hex: '#6e4b30', label: 'Cast. Claro' },
  { hex: '#7d3a20', label: 'Ruivo' },
  { hex: '#b98d44', label: 'Loiro' },
  { hex: '#dfd3a5', label: 'Platinado' },
  { hex: '#7b8290', label: 'Grisalho' },
];

export const STAR_BOOT_OPTIONS: Array<{
  id: string;
  color: string;
  soleColor: string;
  label: string;
}> = [
  { id: 'gold_edition', color: '#f59e0b', soleColor: '#1e293b', label: 'Ouro Estrelato' },
  { id: 'phantom_black', color: '#111827', soleColor: '#e2e8f0', label: 'Preta Clássica' },
  { id: 'crimson_speed', color: '#ef4444', soleColor: '#ffffff', label: 'Vermelha Speed' },
  { id: 'cyber_cyan', color: '#06b6d4', soleColor: '#f8fafc', label: 'Azul Turbo' },
  { id: 'pure_white', color: '#f8fafc', soleColor: '#cbd5e1', label: 'Branca Pura' },
  { id: 'neon_lime', color: '#84cc16', soleColor: '#18181b', label: 'Verde Neon' },
  { id: 'royal_violet', color: '#8b5cf6', soleColor: '#f8fafc', label: 'Roxa Elite' },
  { id: 'rose_strike', color: '#ec4899', soleColor: '#1e293b', label: 'Rosa Strike' },
];

export function getStarBootOption(color: string | undefined) {
  return (
    STAR_BOOT_OPTIONS.find((b) => b.color.toLowerCase() === color?.toLowerCase()) ??
    STAR_BOOT_OPTIONS[0]
  );
}

export interface StarPlayerSave {
  name: string;
  number: number;
  position: StarPosition;
  teamId: string;
  leagueId: CompetitionId;
  overall: number; // 68..99
  xp: number;
  level: number;
  matches: number;
  goals: number;
  assists: number;
  avgRating: number;
  speedBonus: number;
  shotBonus: number;
  staminaBonus: number;
  kitVariant?: KitVariant;
  hairStyle: number; // 0..9
  hairColor: string;
  jerseyStyle: StarJerseyStyle;
  bootColor: string;
}

// Authentic 11v11 FIFA-scaled pitch dimensions (meters)
export const FIELD = {
  halfLength: 50, // 100m total length
  halfWidth: 32,  // 64m total width
  goalHalfWidth: 4.8,
  goalHeight: 3.1,
  goalDepth: 2.8,
  penaltyDepth: 15.5,
  penaltyHalfWidth: 18.5,
  goalAreaDepth: 5.5,
  goalAreaHalfWidth: 8.8,
  centerRadius: 9.0,
  ballRadius: 0.21, // realistic FIFA-proportioned football size
  playerRadius: 0.72,
  gkRadius: 0.78,
} as const;
