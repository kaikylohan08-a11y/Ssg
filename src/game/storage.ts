import type {
  MasterLeagueSave,
  PlayerRecord,
  SavedPreferences,
  StarPlayerSave,
} from './types';

const RECORD_KEY = 'golaco_record_v2';
const PREFS_KEY = 'golaco_prefs_v2';
const MASTER_KEY = 'golaco_master_v1';
const STAR_KEY = 'golaco_star_v1';

export const DEFAULT_RECORD: PlayerRecord = {
  matchesPlayed: 0,
  wins: 0,
  draws: 0,
  losses: 0,
  goalsFor: 0,
  goalsAgainst: 0,
  cupsWon: 0,
  winStreak: 0,
  bestStreak: 0,
};

export const DEFAULT_PREFS: SavedPreferences = {
  homeTeamId: 'flamengo',
  selectedCompetitionId: 'brasileiro',
  difficulty: 'MEDIUM',
  duration: 240,
  muted: false,
  touchMode: 'AUTO',
  cameraPreset: 'BROADCAST',
  timeOfDay: 'NIGHT',
  weather: 'CLEAR',
  homeKitVariant: 'HOME',
  awayKitVariant: 'AWAY',
  graphicsQuality: 'HIGH',
  stadiumStyle: 'CLASSIC',
  grassHeight: 'NORMAL',
};

export const DEFAULT_STAR_PLAYER: StarPlayerSave = {
  name: 'Seu Craque',
  number: 10,
  position: 'ST',
  teamId: 'flamengo',
  leagueId: 'brasileiro',
  overall: 74,
  xp: 0,
  level: 1,
  matches: 0,
  goals: 0,
  assists: 0,
  avgRating: 7.0,
  speedBonus: 0,
  shotBonus: 0,
  staminaBonus: 0,
  kitVariant: 'HOME',
  ethnicity: 'PARDO',
  skinColor: '#b8784c',
  hairStyle: 0,
  hairColor: '#121114',
  beardStyle: 'NONE',
  jerseyStyle: 'SHORT',
  bootColor: '#f59e0b',
};

export function loadRecord(): PlayerRecord {
  try {
    const raw = localStorage.getItem(RECORD_KEY);
    if (!raw) return { ...DEFAULT_RECORD };
    return { ...DEFAULT_RECORD, ...(JSON.parse(raw) as Partial<PlayerRecord>) };
  } catch {
    return { ...DEFAULT_RECORD };
  }
}

export function saveRecord(record: PlayerRecord): void {
  try {
    localStorage.setItem(RECORD_KEY, JSON.stringify(record));
  } catch {
    // ignore quota errors
  }
}

export function updateRecordAfterMatch(
  homeScore: number,
  awayScore: number,
  wonCup: boolean
): PlayerRecord {
  const rec = loadRecord();
  rec.matchesPlayed += 1;
  rec.goalsFor += homeScore;
  rec.goalsAgainst += awayScore;
  if (homeScore > awayScore) {
    rec.wins += 1;
    rec.winStreak += 1;
    if (rec.winStreak > rec.bestStreak) rec.bestStreak = rec.winStreak;
  } else if (homeScore < awayScore) {
    rec.losses += 1;
    rec.winStreak = 0;
  } else {
    rec.draws += 1;
  }
  if (wonCup) rec.cupsWon += 1;
  saveRecord(rec);
  return rec;
}

export function loadPrefs(): SavedPreferences {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return { ...DEFAULT_PREFS };
    const parsed = JSON.parse(raw) as Partial<SavedPreferences> & {
      lightingPreset?: 'NIGHT' | 'SUNSET' | 'RAIN';
    };
    const timeOfDay =
      parsed.timeOfDay === 'DAY' || parsed.timeOfDay === 'SUNSET' || parsed.timeOfDay === 'NIGHT'
        ? parsed.timeOfDay
        : parsed.lightingPreset === 'SUNSET'
          ? 'SUNSET'
          : DEFAULT_PREFS.timeOfDay;
    const weather =
      parsed.weather ?? (parsed.lightingPreset === 'RAIN' ? 'RAIN' : DEFAULT_PREFS.weather);
    const rawDur = parsed.duration as number | undefined;
    const duration =
      rawDur === 120 || rawDur === 240 || rawDur === 300
        ? rawDur
        : rawDur && rawDur <= 120
          ? 120
          : rawDur && rawDur <= 240
            ? 240
            : DEFAULT_PREFS.duration;
    return {
      ...DEFAULT_PREFS,
      ...parsed,
      duration,
      timeOfDay,
      weather,
      homeKitVariant: parsed.homeKitVariant ?? DEFAULT_PREFS.homeKitVariant,
      awayKitVariant: parsed.awayKitVariant ?? DEFAULT_PREFS.awayKitVariant,
      graphicsQuality:
        parsed.graphicsQuality === 'ULTRA' ||
        parsed.graphicsQuality === 'HIGH' ||
        parsed.graphicsQuality === 'MEDIUM' ||
        parsed.graphicsQuality === 'LOW'
          ? parsed.graphicsQuality
          : DEFAULT_PREFS.graphicsQuality,
      stadiumStyle:
        parsed.stadiumStyle === 'TRAINING' ||
        parsed.stadiumStyle === 'CLASSIC' ||
        parsed.stadiumStyle === 'MEGA' ||
        parsed.stadiumStyle === 'CAULDRON' ||
        parsed.stadiumStyle === 'COASTAL'
          ? parsed.stadiumStyle
          : DEFAULT_PREFS.stadiumStyle,
      grassHeight:
        parsed.grassHeight === 'SHORT' ||
        parsed.grassHeight === 'NORMAL' ||
        parsed.grassHeight === 'LONG'
          ? parsed.grassHeight
          : DEFAULT_PREFS.grassHeight,
    };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

export function savePrefs(prefs: SavedPreferences): void {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // ignore quota errors
  }
}

export function loadMasterLeague(): MasterLeagueSave | null {
  try {
    const raw = localStorage.getItem(MASTER_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as MasterLeagueSave;
  } catch {
    return null;
  }
}

export function saveMasterLeague(save: MasterLeagueSave | null): void {
  try {
    if (!save) localStorage.removeItem(MASTER_KEY);
    else localStorage.setItem(MASTER_KEY, JSON.stringify(save));
  } catch {
    // ignore quota errors
  }
}

export function loadStarPlayer(): StarPlayerSave {
  try {
    const raw = localStorage.getItem(STAR_KEY);
    if (!raw) return { ...DEFAULT_STAR_PLAYER };
    return { ...DEFAULT_STAR_PLAYER, ...(JSON.parse(raw) as Partial<StarPlayerSave>) };
  } catch {
    return { ...DEFAULT_STAR_PLAYER };
  }
}

export function saveStarPlayer(star: StarPlayerSave): void {
  try {
    localStorage.setItem(STAR_KEY, JSON.stringify(star));
  } catch {
    // ignore quota errors
  }
}
