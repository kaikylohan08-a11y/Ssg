import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  CloudRain,
  CloudSun,
  Film,
  Gamepad2,
  Moon,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  SkipForward,
  Snowflake,
  Sun,
  Sunset,
  Trophy,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { FieldMinimap } from './components/FieldMinimap';
import { CupHub, MasterLeagueHub, QuickMatchHub, StarCareerHub, TrainingHub } from './components/ModeHub';
import { ReplayHud } from './components/ReplayHud';
import { SplashScreen } from './components/SplashScreen';
import { PenaltyDiveSwipeOverlay, SwipeSetPieceOverlay } from './components/SwipeSetPieceOverlay';
import { TeamCrest } from './components/TeamCrest';
import { TitleMenu } from './components/TitleMenu';
import { TouchControls } from './components/TouchControls';
import { sound } from './game/audio';
import { SoccerEngine3D } from './game/engine3d';
import {
  ALL_TEAMS,
  applyFixtureResult,
  applyKitVariant,
  buildCupOpponentsForComp,
  createNewMasterLeague,
  createTransferMarket,
  generateRoundRobinFixtures,
  getCompetitionById,
  getTeamById,
  getTeamsForCompetition,
  simulateMatchScore,
  sortStandings,
} from './game/leagues';
import {
  loadMasterLeague,
  loadPrefs,
  loadRecord,
  loadStarPlayer,
  saveMasterLeague,
  savePrefs,
  saveStarPlayer,
  updateRecordAfterMatch,
} from './game/storage';
import {
  CAMERA_LABELS,
  type CameraPreset,
  type CompetitionId,
  CUP_STAGE_NAMES,
  type CupRun,
  type Difficulty,
  type GameMode,
  type GameScreen,
  GRAPHICS_LABELS,
  type GraphicsQuality,
  type HudSnapshot,
  type KitVariant,
  type MasterLeagueSave,
  type GrassHeight,
  type MatchDuration,
  type MatchStats,
  type PlayerRecord,
  type ReplayCameraMode,
  type ReplayStateSnapshot,
  type StadiumStyle,
  type StarPlayerSave,
  type SubstitutionRosterSnapshot,
  TACTICAL_MENTALITY_LABELS,
  type TacticalMentality,
  type TeamKit,
  TIME_OF_DAY_LABELS,
  type TimeOfDay,
  type TouchMode,
  TRAINING_DRILL_OPTIONS,
  type TrainingDrillKind,
  type TransferTarget,
  WEATHER_LABELS,
  type Weather,
} from './game/types';



function detectTouchDevice(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(pointer: coarse)').matches ||
    'ontouchstart' in window ||
    navigator.maxTouchPoints > 0
  );
}

function detectPortrait(): boolean {
  if (typeof window === 'undefined') return false;
  return window.innerHeight > window.innerWidth;
}

function tryLockLandscape(): void {
  try {
    const orient = screen.orientation as ScreenOrientation & {
      lock?: (orientation: string) => Promise<void>;
    };
    if (orient && typeof orient.lock === 'function') {
      orient.lock('landscape').catch(() => {
        // Browsers may reject lock outside fullscreen/gesture
      });
    }
  } catch {
    // ignore unsupported environments
  }
}

export default function App() {
  const initialPrefs = useRef(loadPrefs());

  const [screen, setScreen] = useState<GameScreen>('SPLASH');
  const [mode, setMode] = useState<GameMode>('QUICK');
  const [competitionId, setCompetitionId] = useState<CompetitionId>(
    initialPrefs.current.selectedCompetitionId ?? 'brasileiro'
  );
  const [homeTeamId, setHomeTeamId] = useState<string>(
    () => getTeamById(initialPrefs.current.homeTeamId).id
  );
  const [awayTeamId, setAwayTeamId] = useState<string>(() => {
    const resolvedHome = getTeamById(initialPrefs.current.homeTeamId);
    const teams = getTeamsForCompetition(resolvedHome.leagueId);
    const rival = teams.find((t) => t.id !== resolvedHome.id);
    return rival?.id ?? ALL_TEAMS.find((t) => t.id !== resolvedHome.id)?.id ?? ALL_TEAMS[1].id;
  });
  const [homeKitVariant, setHomeKitVariant] = useState<KitVariant>(
    initialPrefs.current.homeKitVariant ?? 'HOME'
  );
  const [awayKitVariant, setAwayKitVariant] = useState<KitVariant>(
    initialPrefs.current.awayKitVariant ?? 'AWAY'
  );
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDay>(initialPrefs.current.timeOfDay ?? 'NIGHT');
  const [weather, setWeather] = useState<Weather>(initialPrefs.current.weather ?? 'CLEAR');
  const [difficulty, setDifficulty] = useState<Difficulty>(initialPrefs.current.difficulty);
  const [duration, setDuration] = useState<MatchDuration>(initialPrefs.current.duration);
  const [muted, setMuted] = useState<boolean>(initialPrefs.current.muted);
  const [touchMode, setTouchMode] = useState<TouchMode>(initialPrefs.current.touchMode);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>(
    initialPrefs.current.cameraPreset ?? 'BROADCAST'
  );
  const [graphicsQuality, setGraphicsQuality] = useState<GraphicsQuality>(
    initialPrefs.current.graphicsQuality ?? 'HIGH'
  );
  const [stadiumStyle, setStadiumStyle] = useState<StadiumStyle>(
    initialPrefs.current.stadiumStyle ?? 'CLASSIC'
  );
  const [grassHeight, setGrassHeight] = useState<GrassHeight>(
    initialPrefs.current.grassHeight ?? 'NORMAL'
  );
  const [record, setRecord] = useState<PlayerRecord>(() => loadRecord());
  const [masterSave, setMasterSave] = useState<MasterLeagueSave | null>(() => loadMasterLeague());
  const [starSave, setStarSave] = useState<StarPlayerSave>(() => loadStarPlayer());
  const [trainingDrill, setTrainingDrill] = useState<TrainingDrillKind>('FREE');

  const [isTouchDevice, setIsTouchDevice] = useState<boolean>(() => detectTouchDevice());
  const [isPortrait, setIsPortrait] = useState<boolean>(() => detectPortrait());
  const [rotateDismissed, setRotateDismissed] = useState(false);

  const [cupRun, setCupRun] = useState<CupRun | null>(null);
  const [activeHomeTeam, setActiveHomeTeam] = useState<TeamKit>(() =>
    getTeamById(initialPrefs.current.homeTeamId)
  );
  const [activeAwayTeam, setActiveAwayTeam] = useState<TeamKit>(() => ALL_TEAMS[1]);
  const [lastStats, setLastStats] = useState<MatchStats | null>(null);
  const [lastXpGain, setLastXpGain] = useState<number>(0);
  const [lastBudgetGain, setLastBudgetGain] = useState<number>(0);
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [replayState, setReplayState] = useState<ReplayStateSnapshot | null>(null);
  const [replayHudHidden, setReplayHudHidden] = useState(false);
  const [subsModalSource, setSubsModalSource] = useState<'HALFTIME' | 'PAUSE' | null>(null);
  const [subsRoster, setSubsRoster] = useState<SubstitutionRosterSnapshot | null>(null);
  const [selectedStarterId, setSelectedStarterId] = useState<number | null>(null);

  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<SoccerEngine3D | null>(null);
  const pressedKeys = useRef<Set<string>>(new Set());

  const screenRef = useRef<GameScreen>(screen);
  screenRef.current = screen;
  const cupRunRef = useRef<CupRun | null>(cupRun);
  cupRunRef.current = cupRun;
  const hudRef = useRef<HudSnapshot | null>(hud);
  hudRef.current = hud;
  const modeRef = useRef<GameMode>(mode);
  modeRef.current = mode;
  const masterSaveRef = useRef<MasterLeagueSave | null>(masterSave);
  masterSaveRef.current = masterSave;
  const starSaveRef = useRef<StarPlayerSave>(starSave);
  starSaveRef.current = starSave;

  const compTeams = useMemo(() => getTeamsForCompetition(competitionId), [competitionId]);
  const currentComp = useMemo(() => getCompetitionById(competitionId), [competitionId]);
  const homeTeam = useMemo(() => {
    return compTeams.find((t) => t.id === homeTeamId) ?? compTeams[0] ?? getTeamById(homeTeamId);
  }, [compTeams, homeTeamId]);
  const quickHomeTeam = useMemo(() => getTeamById(homeTeamId), [homeTeamId]);
  const quickAwayTeam = useMemo(() => {
    const resolved = getTeamById(awayTeamId);
    if (resolved.id !== quickHomeTeam.id) return resolved;
    return ALL_TEAMS.find((t) => t.id !== quickHomeTeam.id) ?? ALL_TEAMS[1];
  }, [awayTeamId, quickHomeTeam.id]);

  useEffect(() => {
    sound.setMuted(muted);
    savePrefs({
      homeTeamId,
      selectedCompetitionId: competitionId,
      difficulty,
      duration,
      muted,
      touchMode,
      cameraPreset,
      timeOfDay,
      weather,
      homeKitVariant,
      awayKitVariant,
      graphicsQuality,
      stadiumStyle,
      grassHeight,
    });
  }, [
    homeTeamId,
    competitionId,
    difficulty,
    duration,
    muted,
    touchMode,
    cameraPreset,
    timeOfDay,
    weather,
    homeKitVariant,
    awayKitVariant,
    graphicsQuality,
    stadiumStyle,
    grassHeight,
  ]);

  useEffect(() => {
    saveMasterLeague(masterSave);
  }, [masterSave]);

  useEffect(() => {
    saveStarPlayer(starSave);
  }, [starSave]);

  useEffect(() => {
    engineRef.current?.setCameraPreset(cameraPreset);
  }, [cameraPreset]);

  useEffect(() => {
    engineRef.current?.setAtmosphere(timeOfDay, weather);
  }, [timeOfDay, weather]);

  useEffect(() => {
    engineRef.current?.setGraphicsQuality(graphicsQuality);
  }, [graphicsQuality]);

  useEffect(() => {
    const onResize = () => {
      setIsTouchDevice(detectTouchDevice());
      setIsPortrait(detectPortrait());
      engineRef.current?.handleResize();
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
    };
  }, []);

  const showTouchControls = touchMode === 'ON' || (touchMode === 'AUTO' && isTouchDevice);

  const toggleMute = () => {
    sound.unlock();
    setMuted((prev) => {
      const next = !prev;
      sound.setMuted(next);
      if (!next) sound.playToggle();
      return next;
    });
  };

  const cycleTouchMode = () => {
    sound.unlock();
    sound.playToggle();
    setTouchMode((prev) => (prev === 'AUTO' ? 'ON' : prev === 'ON' ? 'OFF' : 'AUTO'));
  };

  const cycleCameraPreset = () => {
    sound.unlock();
    sound.playToggle();
    setCameraPreset((prev) => {
      const order: CameraPreset[] =
        modeRef.current === 'STAR'
          ? ['PLAYER', 'CLOSE', 'BROADCAST', 'ELEVATED']
          : ['BROADCAST', 'ELEVATED', 'CLOSE', 'PLAYER'];
      const idx = order.indexOf(prev);
      return order[(idx + 1) % order.length];
    });
  };

  const toggleTimeOfDay = () => {
    sound.unlock();
    sound.playToggle();
    setTimeOfDay((prev) => (prev === 'DAY' ? 'SUNSET' : prev === 'SUNSET' ? 'NIGHT' : 'DAY'));
  };

  const cycleWeather = () => {
    sound.unlock();
    sound.playToggle();
    setWeather((prev) => (prev === 'CLEAR' ? 'RAIN' : prev === 'RAIN' ? 'SNOW' : 'CLEAR'));
  };

  const touchModeLabel =
    touchMode === 'AUTO' ? 'Auto' : touchMode === 'ON' ? 'Visível' : 'Oculto';

  const handleSelectCompetition = (nextCompId: CompetitionId) => {
    sound.unlock();
    sound.playTap();
    setCompetitionId(nextCompId);
    const teams = getTeamsForCompetition(nextCompId);
    if (teams.length > 0) {
      const nextHome = teams.some((t) => t.id === homeTeamId) ? homeTeamId : teams[0].id;
      setHomeTeamId(nextHome);
      if (!teams.some((t) => t.id === awayTeamId && t.id !== nextHome)) {
        const rival = teams.find((t) => t.id !== nextHome);
        if (rival) setAwayTeamId(rival.id);
      }
    }
  };

  const startMatchWith = useCallback(
    (
      home: TeamKit,
      away: TeamKit,
      isCup: boolean,
      starCfg: StarPlayerSave | null,
      drill: TrainingDrillKind | null = null
    ) => {
      sound.unlock();
      tryLockLandscape();
      setActiveHomeTeam(home);
      setActiveAwayTeam(away);
      setLastStats(null);
      setLastXpGain(0);
      setLastBudgetGain(0);
      setRotateDismissed(false);
      setScreen('PLAYING');

      const startCam: CameraPreset =
        starCfg || drill === 'PENALTY_DEFEND' ? 'PLAYER' : cameraPreset;

      requestAnimationFrame(() => {
        if (!canvasMountRef.current) return;
        engineRef.current?.dispose();
        const engine = new SoccerEngine3D(
          canvasMountRef.current,
          home,
          away,
          difficulty,
          duration,
          isCup,
          startCam,
          timeOfDay,
          weather,
          starCfg,
          {
            onHudUpdate: (snapshot) => setHud(snapshot),
            onMatchOver: (stats, homeScore, awayScore) => {
              const currentMode = modeRef.current;
              const currentCup = cupRunRef.current;
              let wonCup = false;

              if (currentMode === 'CUP' && currentCup) {
                if (homeScore > awayScore) {
                  if (currentCup.stage >= 2) {
                    wonCup = true;
                    setCupRun({ ...currentCup, won: true });
                  } else {
                    setCupRun({ ...currentCup });
                  }
                } else {
                  setCupRun({ ...currentCup, eliminated: true });
                }
              }

              if (currentMode === 'MASTER') {
                const ms = masterSaveRef.current;
                if (ms && ms.round < ms.fixtures.length) {
                  const roundMatches = ms.fixtures[ms.round];
                  let nextStandings = [...ms.standings];
                  for (const [hId, aId] of roundMatches) {
                    if (hId === ms.teamId || aId === ms.teamId) {
                      const hg = hId === ms.teamId ? homeScore : awayScore;
                      const ag = hId === ms.teamId ? awayScore : homeScore;
                      nextStandings = applyFixtureResult(nextStandings, hId, aId, hg, ag);
                    } else {
                      const [simH, simA] = simulateMatchScore(
                        getTeamById(hId).rating,
                        getTeamById(aId).rating
                      );
                      nextStandings = applyFixtureResult(nextStandings, hId, aId, simH, simA);
                    }
                  }
                  const nextRound = ms.round + 1;
                  let prize = homeScore > awayScore ? 6 : homeScore === awayScore ? 3 : 1;
                  let nextTitles = ms.titles;
                  if (nextRound >= ms.fixtures.length) {
                    const top = sortStandings(nextStandings)[0];
                    if (top?.teamId === ms.teamId) {
                      wonCup = true;
                      prize += 25;
                      nextTitles += 1;
                    }
                  }
                  setLastBudgetGain(prize);
                  setMasterSave({
                    ...ms,
                    round: nextRound,
                    budget: ms.budget + prize,
                    standings: nextStandings,
                    titles: nextTitles,
                  });
                }
              }

              if (currentMode === 'STAR') {
                const curStar = starSaveRef.current;
                const earnedXp =
                  30 +
                  stats.starGoals * 35 +
                  stats.starAssists * 25 +
                  Math.max(0, Math.round((stats.starRating - 5) * 10));
                let totalXp = curStar.xp + earnedXp;
                let level = curStar.level;
                while (totalXp >= 120) {
                  totalXp -= 120;
                  level += 1;
                }
                const nextMatches = curStar.matches + 1;
                const nextAvg =
                  (curStar.avgRating * curStar.matches + stats.starRating) / nextMatches;
                setLastXpGain(earnedXp);
                setStarSave({
                  ...curStar,
                  xp: totalXp,
                  level,
                  matches: nextMatches,
                  goals: curStar.goals + stats.starGoals,
                  assists: curStar.assists + stats.starAssists,
                  avgRating: Number(nextAvg.toFixed(1)),
                });
              }

              const updated = updateRecordAfterMatch(homeScore, awayScore, wonCup);
              setRecord(updated);
              setLastStats(stats);
              setScreen('MATCH_OVER');
            },
          },
          graphicsQuality,
          stadiumStyle,
          drill,
          grassHeight
        );
        engineRef.current = engine;
        engine.start();
      });
    },
    [difficulty, duration, cameraPreset, timeOfDay, weather, graphicsQuality, stadiumStyle, grassHeight]
  );

  // Direct hub entry buttons from TITLE_MENU
  const openModeHub = (target: GameMode) => {
    sound.unlock();
    sound.playConfirm();
    tryLockLandscape();
    setMode(target);
    if (target === 'QUICK') {
      setScreen('QUICK_HUB');
    } else if (target === 'STAR') {
      setScreen('STAR_HUB');
    } else if (target === 'MASTER') {
      if (!masterSave) {
        const masterLeague =
          competitionId !== 'selecoes'
            ? competitionId
            : quickHomeTeam.leagueId !== 'selecoes'
              ? quickHomeTeam.leagueId
              : 'brasileiro';
        const masterPool = getTeamsForCompetition(masterLeague);
        const masterTeam = masterPool.some((t) => t.id === quickHomeTeam.id)
          ? quickHomeTeam.id
          : masterPool[0]?.id ?? quickHomeTeam.id;
        setMasterSave(createNewMasterLeague(masterLeague, masterTeam));
      }
      setScreen('MASTER_HUB');
    } else if (target === 'TRAINING') {
      setScreen('TRAINING_HUB');
    } else {
      setScreen('CUP_HUB');
    }
  };

  const trainingAwayTeam =
    compTeams.find((t) => t.id === awayTeamId && t.id !== homeTeam.id) ??
    compTeams.find((t) => t.id !== homeTeam.id) ??
    quickAwayTeam;

  const handleStartTraining = () => {
    sound.playConfirm();
    setCupRun(null);
    const home = applyKitVariant(homeTeam, homeKitVariant);
    const drillInfo =
      TRAINING_DRILL_OPTIONS.find((d) => d.id === trainingDrill) ?? TRAINING_DRILL_OPTIONS[0];
    const awayBase = drillInfo.needsOpponent
      ? trainingAwayTeam
      : compTeams.find((t) => t.id !== homeTeam.id) ?? ALL_TEAMS.find((t) => t.id !== homeTeam.id)!;
    const away = applyKitVariant(awayBase, awayKitVariant);
    startMatchWith(home, away, false, null, trainingDrill);
  };

  const handleStartQuickMatch = () => {
    sound.playConfirm();
    setCupRun(null);
    const home = applyKitVariant(quickHomeTeam, homeKitVariant);
    const away = applyKitVariant(quickAwayTeam, awayKitVariant);
    startMatchWith(home, away, false, null);
  };

  const handleStartCup = () => {
    sound.playConfirm();
    const opps = buildCupOpponentsForComp(competitionId, homeTeam.id);
    const run: CupRun = {
      competitionId,
      stage: 0,
      opponents: opps,
      won: false,
      eliminated: false,
    };
    setCupRun(run);
    const home = applyKitVariant(homeTeam, homeKitVariant);
    startMatchWith(home, opps[0], true, null);
  };

  const handlePlayMasterRound = () => {
    if (!masterSave || masterSave.round >= masterSave.fixtures.length) return;
    sound.playConfirm();
    const fixtures = masterSave.fixtures[masterSave.round];
    const match = fixtures.find(([h, a]) => h === masterSave.teamId || a === masterSave.teamId);
    if (!match) return;
    const oppId = match[0] === masterSave.teamId ? match[1] : match[0];
    const baseHome = applyKitVariant(getTeamById(masterSave.teamId), masterSave.kitVariant ?? 'HOME');
    const boostedHome: TeamKit = {
      ...baseHome,
      rating: Math.min(99, baseHome.rating + masterSave.teamBonusRating),
    };
    const away = getTeamById(oppId);
    startMatchWith(boostedHome, away, false, null);
  };

  const handleBuyTransfer = (target: TransferTarget) => {
    if (!masterSave || target.bought || masterSave.budget < target.price) return;
    sound.playConfirm();
    setMasterSave({
      ...masterSave,
      budget: masterSave.budget - target.price,
      teamBonusRating: masterSave.teamBonusRating + target.ratingBoost,
      transfers: masterSave.transfers.map((tr) =>
        tr.id === target.id ? { ...tr, bought: true } : tr
      ),
    });
  };

  const handleNextMasterSeason = () => {
    if (!masterSave) return;
    sound.playConfirm();
    const teams = getTeamsForCompetition(masterSave.leagueId);
    const ids = teams.map((t) => t.id);
    if (!ids.includes(masterSave.teamId)) ids.unshift(masterSave.teamId);
    const nextSeason = masterSave.season + 1;
    setMasterSave({
      ...masterSave,
      season: nextSeason,
      round: 0,
      budget: masterSave.budget + 15,
      standings: ids.map((id) => ({
        teamId: id,
        played: 0,
        won: 0,
        drawn: 0,
        lost: 0,
        gf: 0,
        ga: 0,
        points: 0,
      })),
      fixtures: generateRoundRobinFixtures(ids),
      transfers: createTransferMarket(nextSeason),
    });
  };

  const handleResetMasterLeague = (nextLeagueId?: CompetitionId, nextTeamId?: string) => {
    sound.playBack();
    const fallbackTeam = getTeamById(homeTeamId);
    const targetLeague =
      nextLeagueId ??
      (competitionId !== 'selecoes'
        ? competitionId
        : fallbackTeam.leagueId !== 'selecoes'
          ? fallbackTeam.leagueId
          : 'brasileiro');
    const targetPool = getTeamsForCompetition(targetLeague);
    const targetTeam =
      nextTeamId ??
      (targetPool.some((t) => t.id === fallbackTeam.id)
        ? fallbackTeam.id
        : targetPool[0]?.id ?? fallbackTeam.id);
    setMasterSave(createNewMasterLeague(targetLeague, targetTeam));
  };

  const handlePlayStarMatch = () => {
    sound.playConfirm();
    const myClub = applyKitVariant(getTeamById(starSave.teamId), starSave.kitVariant ?? 'HOME');
    const leaguePool = getTeamsForCompetition(starSave.leagueId).filter(
      (t) => t.id !== starSave.teamId
    );
    const pool =
      leaguePool.length > 0 ? leaguePool : ALL_TEAMS.filter((t) => t.id !== starSave.teamId);
    const rival = pool[Math.floor(Math.random() * pool.length)];
    startMatchWith(myClub, rival, false, starSave);
  };

  const handleAdvanceCup = () => {
    if (!cupRun || cupRun.stage >= 2) return;
    sound.unlock();
    sound.playConfirm();
    const nextStage = cupRun.stage + 1;
    setCupRun({ ...cupRun, stage: nextStage });
    const home = applyKitVariant(homeTeam, homeKitVariant);
    startMatchWith(home, cupRun.opponents[nextStage], true, null);
  };

  const handleRematch = () => {
    sound.unlock();
    sound.playConfirm();
    if (mode === 'MASTER') {
      engineRef.current?.dispose();
      engineRef.current = null;
      setScreen('MASTER_HUB');
      return;
    }
    if (mode === 'STAR') {
      engineRef.current?.dispose();
      engineRef.current = null;
      setScreen('STAR_HUB');
      return;
    }
    if (mode === 'CUP' && cupRun && (cupRun.won || cupRun.eliminated)) {
      engineRef.current?.dispose();
      engineRef.current = null;
      setScreen('CUP_HUB');
      return;
    }
    setLastStats(null);
    setSubsModalSource(null);
    setSelectedStarterId(null);
    setScreen('PLAYING');
    if (engineRef.current) {
      engineRef.current.resetMatch();
      engineRef.current.setPaused(false);
    } else {
      startMatchWith(
        activeHomeTeam,
        activeAwayTeam,
        mode === 'CUP',
        null,
        mode === 'TRAINING' ? trainingDrill : null
      );
    }
  };

  const handleTogglePause = useCallback(() => {
    setSubsModalSource(null);
    setSelectedStarterId(null);
    setScreen((prev) => {
      if (prev === 'PLAYING') {
        sound.playTap();
        engineRef.current?.setPaused(true);
        return 'PAUSED';
      }
      if (prev === 'PAUSED') {
        sound.playConfirm();
        engineRef.current?.setPaused(false);
        return 'PLAYING';
      }
      if (prev === 'REPLAY') {
        sound.playBack();
        engineRef.current?.exitReplayMode();
        setReplayState(null);
        setReplayHudHidden(false);
        return 'PAUSED';
      }
      return prev;
    });
  }, []);

  const handleEnterReplay = useCallback(() => {
    const eng = engineRef.current;
    if (!eng || !eng.hasReplayData()) return;
    sound.playConfirm();
    setReplayHudHidden(false);
    const ok = eng.enterReplayMode((snap) => setReplayState(snap));
    if (ok) {
      setReplayState(eng.getReplayState());
      setScreen('REPLAY');
    }
  }, []);

  const handleExitReplay = useCallback(() => {
    sound.playBack();
    engineRef.current?.exitReplayMode();
    setReplayState(null);
    setReplayHudHidden(false);
    setScreen('PAUSED');
  }, []);

  const handleReturnToMenu = () => {
    sound.playBack();
    engineRef.current?.dispose();
    engineRef.current = null;
    setHud(null);
    setReplayState(null);
    setReplayHudHidden(false);
    setSubsModalSource(null);
    setSubsRoster(null);
    setSelectedStarterId(null);
    setLastStats(null);
    setCupRun(null);
    setScreen('TITLE_MENU');
  };

  const openSubsModal = (source: 'HALFTIME' | 'PAUSE') => {
    const roster = engineRef.current?.getSubstitutionRoster();
    if (!roster) return;
    sound.playConfirm();
    if (source === 'HALFTIME') {
      engineRef.current?.setPaused(true);
    }
    setSubsRoster(roster);
    setSelectedStarterId(null);
    setSubsModalSource(source);
  };

  const closeSubsModal = (startSecondHalf = false) => {
    const src = subsModalSource;
    if (startSecondHalf) sound.playConfirm();
    else sound.playBack();
    setSubsModalSource(null);
    setSelectedStarterId(null);
    if (src === 'HALFTIME') {
      if (startSecondHalf) {
        engineRef.current?.skipHalftime();
      } else {
        engineRef.current?.setPaused(false);
      }
    }
  };

  const handleConfirmSubstitution = (benchIndex: number) => {
    if (selectedStarterId === null || !engineRef.current) return;
    const ok = engineRef.current.makeSubstitution(selectedStarterId, benchIndex);
    if (ok) {
      sound.playConfirm();
      setSubsRoster(engineRef.current.getSubstitutionRoster());
      setSelectedStarterId(null);
    }
  };

  useEffect(() => {
    return () => {
      engineRef.current?.dispose();
    };
  }, []);

  // Desktop keyboard controls (mapped to DLS A / B / C!)
  useEffect(() => {
    const syncMoveFromKeys = () => {
      const keys = pressedKeys.current;
      let mx = 0;
      let my = 0;
      if (keys.has('ArrowLeft') || keys.has('KeyA')) mx -= 1;
      if (keys.has('ArrowRight') || keys.has('KeyD')) mx += 1;
      if (keys.has('ArrowUp') || keys.has('KeyW')) my -= 1;
      if (keys.has('ArrowDown') || keys.has('KeyS')) my += 1;
      engineRef.current?.setInputState({ moveX: mx, moveY: my });
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (screenRef.current === 'REPLAY') {
        const eng = engineRef.current;
        if (e.code === 'Escape' || e.code === 'KeyP') {
          e.preventDefault();
          handleExitReplay();
        } else if (e.code === 'Space') {
          e.preventDefault();
          if (eng) eng.setReplayPlaying(!eng.getReplayState().playing);
        } else if (e.code === 'ArrowLeft') {
          e.preventDefault();
          eng?.stepReplayTime(-0.6);
        } else if (e.code === 'ArrowRight') {
          e.preventDefault();
          eng?.stepReplayTime(0.6);
        } else if (e.code === 'KeyC') {
          e.preventDefault();
          if (eng) {
            const order: ReplayCameraMode[] = ['ORBIT', 'BROADCAST', 'BALL', 'PLAYER'];
            const idx = order.indexOf(eng.getReplayState().cameraMode);
            eng.setReplayCameraMode(order[(idx + 1) % order.length]);
          }
        } else if (e.code === 'KeyH') {
          e.preventDefault();
          setReplayHudHidden((v) => !v);
        }
        return;
      }
      if (e.code === 'KeyP' || e.code === 'Escape') {
        if (
          screenRef.current === 'PLAYING' &&
          (hudRef.current?.goalBanner ||
            hudRef.current?.cardBanner ||
            hudRef.current?.offsideBanner ||
            hudRef.current?.phase === 'INTRO')
        ) {
          e.preventDefault();
          engineRef.current?.skipCutscene();
          return;
        }
        if (screenRef.current === 'PLAYING' || screenRef.current === 'PAUSED') {
          e.preventDefault();
          handleTogglePause();
        }
        return;
      }
      if (screenRef.current !== 'PLAYING') return;

      if (
        (hudRef.current?.goalBanner ||
          hudRef.current?.cardBanner ||
          hudRef.current?.offsideBanner ||
          hudRef.current?.phase === 'INTRO' ||
          hudRef.current?.phase === 'HALFTIME') &&
        (e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyK' || e.code === 'KeyE')
      ) {
        e.preventDefault();
        if (hudRef.current?.phase === 'HALFTIME') engineRef.current?.skipHalftime();
        else engineRef.current?.skipCutscene();
        return;
      }

      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      if (e.repeat) return;
      sound.unlock();
      pressedKeys.current.add(e.code);

      if (
        ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(
          e.code
        )
      ) {
        syncMoveFromKeys();
      } else if (e.code === 'Space' || e.code === 'KeyJ' || e.code === 'KeyX') {
        engineRef.current?.triggerShootDown();
      } else if (e.code === 'KeyH' || e.code === 'KeyI') {
        engineRef.current?.triggerShootDown();
        engineRef.current?.setFinesseShot(true);
      } else if (e.code === 'KeyT') {
        engineRef.current?.triggerShootDown();
        engineRef.current?.setChipShot(true);
      } else if (e.code === 'KeyM') {
        engineRef.current?.cycleTacticalMentality();
      } else if (e.code === 'KeyN') {
        engineRef.current?.triggerSecondManPress(true);
      } else if (e.code === 'KeyO') {
        engineRef.current?.triggerOffsideTrap();
      } else if (e.code === 'KeyK' || e.code === 'KeyE' || e.code === 'KeyZ') {
        engineRef.current?.triggerPassDown();
      } else if (e.code === 'KeyB') {
        engineRef.current?.triggerStandTackle();
      } else if (e.code === 'KeyG' || e.code === 'KeyR') {
        engineRef.current?.triggerPassDown();
        engineRef.current?.setCrossPass(true);
      } else if (e.code === 'KeyQ' || e.code === 'KeyL' || e.code === 'KeyC') {
        engineRef.current?.triggerLobDown();
      } else if (e.code === 'KeyY') {
        engineRef.current?.triggerLobDown();
        engineRef.current?.setLoftedThrough(true);
      } else if (e.code === 'Backspace' || e.code === 'KeyU') {
        e.preventDefault();
        engineRef.current?.triggerSuperCancel();
      } else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        engineRef.current?.triggerSprint(true);
      } else if (e.code === 'KeyF' || e.code === 'KeyV') {
        const up = pressedKeys.current.has('ArrowUp') || pressedKeys.current.has('KeyW');
        const down = pressedKeys.current.has('ArrowDown') || pressedKeys.current.has('KeyS');
        const left = pressedKeys.current.has('ArrowLeft') || pressedKeys.current.has('KeyA');
        const right = pressedKeys.current.has('ArrowRight') || pressedKeys.current.has('KeyD');
        const skillKind = up ? 'RAINBOW' : down ? 'PULLBACK' : left ? 'STEPOVER_LEFT' : right ? 'STEPOVER_RIGHT' : 'STEPOVER_RIGHT';
        engineRef.current?.triggerSkill(skillKind);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      pressedKeys.current.delete(e.code);
      if (screenRef.current !== 'PLAYING') return;

      if (
        ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(
          e.code
        )
      ) {
        syncMoveFromKeys();
      } else if (
        e.code === 'Space' ||
        e.code === 'KeyJ' ||
        e.code === 'KeyX' ||
        e.code === 'KeyT' ||
        e.code === 'KeyH' ||
        e.code === 'KeyI'
      ) {
        engineRef.current?.triggerShootUp();
      } else if (e.code === 'KeyK' || e.code === 'KeyE' || e.code === 'KeyZ' || e.code === 'KeyG' || e.code === 'KeyR') {
        engineRef.current?.triggerPassUp();
      } else if (e.code === 'KeyQ' || e.code === 'KeyL' || e.code === 'KeyC' || e.code === 'KeyY') {
        engineRef.current?.triggerLobUp();
      } else if (e.code === 'KeyN') {
        engineRef.current?.triggerSecondManPress(false);
      } else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        engineRef.current?.triggerSprint(false);
      }
    };

    const onBlur = () => {
      pressedKeys.current.clear();
      engineRef.current?.cancelAllInputs();
    };

    window.addEventListener('keydown', onKeyDown, { passive: false });
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [handleTogglePause]);

  // ==================== 4 DEDICATED MODE LOBBIES ====================
  if (screen === 'QUICK_HUB') {
    return (
      <QuickMatchHub
        competitionId={quickHomeTeam.leagueId}
        homeTeamId={quickHomeTeam.id}
        awayTeamId={quickAwayTeam.id}
        homeKitVariant={homeKitVariant}
        awayKitVariant={awayKitVariant}
        timeOfDay={timeOfDay}
        weather={weather}
        stadiumStyle={stadiumStyle}
        grassHeight={grassHeight}
        difficulty={difficulty}
        duration={duration}
        cameraPreset={cameraPreset}
        onChangeCompetition={(nextCompId) => {
          setCompetitionId(nextCompId);
        }}
        onChangeHomeTeam={(id) => {
          sound.playTap();
          setHomeTeamId(id);
        }}
        onChangeAwayTeam={(id) => {
          sound.playTap();
          setAwayTeamId(id);
        }}
        onChangeHomeKit={(v) => {
          sound.playTap();
          setHomeKitVariant(v);
        }}
        onChangeAwayKit={(v) => {
          sound.playTap();
          setAwayKitVariant(v);
        }}
        onChangeTimeOfDay={(v) => {
          sound.playTap();
          setTimeOfDay(v);
        }}
        onChangeWeather={(v) => {
          sound.playTap();
          setWeather(v);
        }}
        onChangeStadiumStyle={(v) => {
          sound.playTap();
          setStadiumStyle(v);
        }}
        onChangeGrassHeight={(v) => {
          sound.playTap();
          setGrassHeight(v);
        }}
        onChangeDifficulty={(d) => {
          sound.playTap();
          setDifficulty(d);
        }}
        onChangeDuration={(d) => {
          sound.playTap();
          setDuration(d);
        }}
        onChangeCamera={(c) => {
          sound.playTap();
          setCameraPreset(c);
        }}
        onStartMatch={handleStartQuickMatch}
        onBack={() => {
          sound.playBack();
          setScreen('TITLE_MENU');
        }}
      />
    );
  }

  if (screen === 'CUP_HUB') {
    return (
      <CupHub
        competitionId={competitionId}
        homeTeamId={homeTeam.id}
        kitVariant={homeKitVariant}
        timeOfDay={timeOfDay}
        weather={weather}
        stadiumStyle={stadiumStyle}
        grassHeight={grassHeight}
        difficulty={difficulty}
        duration={duration}
        cameraPreset={cameraPreset}
        cupsWon={record.cupsWon}
        onChangeCompetition={handleSelectCompetition}
        onChangeHomeTeam={(id) => {
          sound.playTap();
          setHomeTeamId(id);
        }}
        onChangeKit={(v) => {
          sound.playToggle();
          setHomeKitVariant(v);
        }}
        onChangeTimeOfDay={(v) => {
          sound.playToggle();
          setTimeOfDay(v);
        }}
        onChangeWeather={(v) => {
          sound.playToggle();
          setWeather(v);
        }}
        onChangeStadiumStyle={(v) => {
          sound.playTap();
          setStadiumStyle(v);
        }}
        onChangeGrassHeight={(v) => {
          sound.playTap();
          setGrassHeight(v);
        }}
        onChangeDifficulty={(d) => {
          sound.playTap();
          setDifficulty(d);
        }}
        onChangeDuration={(d) => {
          sound.playTap();
          setDuration(d);
        }}
        onChangeCamera={(c) => {
          sound.playTap();
          setCameraPreset(c);
        }}
        onStartCup={handleStartCup}
        onBack={() => {
          sound.playBack();
          setScreen('TITLE_MENU');
        }}
      />
    );
  }

  if (screen === 'MASTER_HUB' && masterSave) {
    return (
      <MasterLeagueHub
        save={masterSave}
        timeOfDay={timeOfDay}
        weather={weather}
        stadiumStyle={stadiumStyle}
        grassHeight={grassHeight}
        onChangeTimeOfDay={(v) => {
          sound.playToggle();
          setTimeOfDay(v);
        }}
        onChangeWeather={(v) => {
          sound.playToggle();
          setWeather(v);
        }}
        onChangeStadiumStyle={(v) => {
          sound.playTap();
          setStadiumStyle(v);
        }}
        onChangeGrassHeight={(v) => {
          sound.playTap();
          setGrassHeight(v);
        }}
        onChangeKit={(v) => {
          sound.playToggle();
          setMasterSave({ ...masterSave, kitVariant: v });
        }}
        onPlayNext={handlePlayMasterRound}
        onBuyTransfer={handleBuyTransfer}
        onNextSeason={handleNextMasterSeason}
        onResetLeague={handleResetMasterLeague}
        onBack={() => {
          sound.playBack();
          setScreen('TITLE_MENU');
        }}
      />
    );
  }

  if (screen === 'STAR_HUB') {
    return (
      <StarCareerHub
        star={starSave}
        timeOfDay={timeOfDay}
        weather={weather}
        stadiumStyle={stadiumStyle}
        grassHeight={grassHeight}
        onChangeTimeOfDay={(v) => {
          sound.playToggle();
          setTimeOfDay(v);
        }}
        onChangeWeather={(v) => {
          sound.playToggle();
          setWeather(v);
        }}
        onChangeStadiumStyle={(v) => {
          sound.playTap();
          setStadiumStyle(v);
        }}
        onChangeGrassHeight={(v) => {
          sound.playTap();
          setGrassHeight(v);
        }}
        onUpdateStar={setStarSave}
        onPlayMatch={handlePlayStarMatch}
        onBack={() => {
          sound.playBack();
          setScreen('TITLE_MENU');
        }}
      />
    );
  }

  if (screen === 'TRAINING_HUB') {
    return (
      <TrainingHub
        drill={trainingDrill}
        competitionId={competitionId}
        homeTeamId={homeTeam.id}
        awayTeamId={trainingAwayTeam.id}
        homeKitVariant={homeKitVariant}
        awayKitVariant={awayKitVariant}
        timeOfDay={timeOfDay}
        weather={weather}
        difficulty={difficulty}
        cameraPreset={cameraPreset}
        onChangeDrill={(d) => {
          sound.playTap();
          setTrainingDrill(d);
        }}
        onChangeCompetition={handleSelectCompetition}
        onChangeHomeTeam={(id) => {
          sound.playTap();
          setHomeTeamId(id);
        }}
        onChangeAwayTeam={(id) => {
          sound.playTap();
          setAwayTeamId(id);
        }}
        onChangeHomeKit={(v) => {
          sound.playToggle();
          setHomeKitVariant(v);
        }}
        onChangeAwayKit={(v) => {
          sound.playToggle();
          setAwayKitVariant(v);
        }}
        onChangeTimeOfDay={(v) => {
          sound.playToggle();
          setTimeOfDay(v);
        }}
        onChangeWeather={(v) => {
          sound.playToggle();
          setWeather(v);
        }}
        onChangeDifficulty={(d) => {
          sound.playTap();
          setDifficulty(d);
        }}
        onChangeCamera={(c) => {
          sound.playTap();
          setCameraPreset(c);
        }}
        onStartTraining={handleStartTraining}
        onBack={() => {
          sound.playBack();
          setScreen('TITLE_MENU');
        }}
      />
    );
  }

  const totalPoss = lastStats
    ? Math.max(1, lastStats.homePossessionTicks + lastStats.awayPossessionTicks)
    : 1;
  const homePossPct = lastStats
    ? Math.round((lastStats.homePossessionTicks / totalPoss) * 100)
    : 50;
  const awayPossPct = 100 - homePossPct;
  const isWin = lastStats ? lastStats.homeScore > lastStats.awayScore : false;
  const isDraw = lastStats ? lastStats.homeScore === lastStats.awayScore : false;

  const handleCycleAtmosphere = () => {
    sound.unlock();
    sound.playToggle();
    const combos: Array<{ t: TimeOfDay; w: Weather }> = [
      { t: 'DAY', w: 'CLEAR' },
      { t: 'SUNSET', w: 'CLEAR' },
      { t: 'NIGHT', w: 'CLEAR' },
      { t: 'DAY', w: 'RAIN' },
      { t: 'SUNSET', w: 'RAIN' },
      { t: 'NIGHT', w: 'RAIN' },
      { t: 'DAY', w: 'SNOW' },
      { t: 'SUNSET', w: 'SNOW' },
      { t: 'NIGHT', w: 'SNOW' },
    ];
    const idx = combos.findIndex((c) => c.t === timeOfDay && c.w === weather);
    const next = combos[(idx + 1) % combos.length];
    setTimeOfDay(next.t);
    setWeather(next.w);
  };

  const handleCycleGraphics = () => {
    sound.unlock();
    sound.playToggle();
    const order: GraphicsQuality[] = ['ULTRA', 'HIGH', 'MEDIUM', 'LOW'];
    const idx = order.indexOf(graphicsQuality);
    setGraphicsQuality(order[(idx + 1) % order.length]);
  };

  // ==================== PRESS TO START SPLASH SCREEN ====================
  if (screen === 'SPLASH') {
    return (
      <SplashScreen
        muted={muted}
        onToggleMute={toggleMute}
        onEnterMenu={() => setScreen('TITLE_MENU')}
      />
    );
  }

  // ==================== eFootball/PES-STYLE MAIN MENU ====================
  if (screen === 'TITLE_MENU') {
    return (
      <TitleMenu
        record={record}
        starSave={starSave}
        hasMasterSave={Boolean(masterSave)}
        masterSeason={masterSave?.season}
        timeOfDay={timeOfDay}
        weather={weather}
        graphicsQuality={graphicsQuality}
        muted={muted}
        onOpenMode={openModeHub}
        onCycleAtmosphere={handleCycleAtmosphere}
        onCycleGraphics={handleCycleGraphics}
        onToggleMute={toggleMute}
      />
    );
  }

  // ==================== ACTIVE 3D GAME / PAUSED / MATCH OVER ====================
  return (
    <div className="fixed inset-0 bg-[#0D1B2A] overflow-hidden select-none">
      {/* Isolated WebGL mount container outside React HUD overlays */}
      <div
        ref={canvasMountRef}
        className="absolute inset-0 h-full w-full"
        style={{ touchAction: 'none' }}
      />

      {/* Non-blocking portrait hint banner on touch phones */}
      {screen === 'PLAYING' && isTouchDevice && isPortrait && !rotateDismissed && (
        <div className="fixed inset-x-3 top-14 z-40 flex items-center justify-between gap-2 rounded-xl bg-[#0B1A13]/95 border border-[#F5B700]/60 px-3 py-2 text-xs text-stone-100">
          <div className="flex items-center gap-2">
            <RotateCw className="w-4 h-4 text-[#F5B700] shrink-0" />
            <span>Gire o celular para jogar na horizontal.</span>
          </div>
          <button
            type="button"
            onClick={() => setRotateDismissed(true)}
            className="text-[11px] font-bold text-[#F5B700] px-2 py-1 cursor-pointer"
          >
            OK
          </button>
        </div>
      )}

      {/* WebGL fallback notice if GPU context lost */}
      {hud?.webglError && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1A13]/95 p-6 text-center">
          <div className="max-w-sm space-y-4">
            <h2 className="font-display text-3xl font-bold text-white">
              Contexto 3D interrompido
            </h2>
            <p className="text-sm text-stone-300">
              Seu navegador pausou a renderização gráfica. Toque abaixo para retomar a partida.
            </p>
            <button
              type="button"
              onClick={handleRematch}
              className="min-h-[46px] px-6 rounded-xl bg-[#F5B700] font-semibold text-[#0B1A13]"
            >
              Retomar Jogo
            </button>
          </div>
        </div>
      )}

      {/* Compact Top Broadcast Scoreboard (NO backdrop-blur over WebGL!) */}
      {screen !== 'REPLAY' && (
      <header className="pointer-events-none fixed inset-x-0 top-1 z-20 flex items-center justify-between px-2.5 pt-safe sm:px-4">
        <div className="flex items-center gap-1.5 min-w-14 sm:min-w-32">
          {hud?.starMode && (
            <div className="pointer-events-auto rounded-lg bg-[#0B1A13]/90 border border-[#F5B700]/55 px-2 py-1 text-[11px] font-extrabold text-[#F5B700] tabular-nums whitespace-nowrap">
              Nota {hud.starRating.toFixed(1)}
            </div>
          )}
          {screen === 'PLAYING' &&
            (!hud?.trainingDrill || hud.trainingDrill === 'MATCH_11V11') && (
              <button
                type="button"
                onClick={() => {
                  sound.playTap();
                  engineRef.current?.cycleTacticalMentality();
                }}
                title={`Tática (M): ${TACTICAL_MENTALITY_LABELS[hud?.tacticalMentality ?? 'BALANCED'].label}`}
                aria-label="Alternar mentalidade tática"
                className={`pointer-events-auto rounded-lg border px-2 py-1 text-[11px] font-extrabold tracking-wide whitespace-nowrap transition-colors cursor-pointer ${
                  hud?.tacticalMentality === 'ATTACKING'
                    ? 'bg-rose-500/25 border-rose-400/70 text-rose-200'
                    : hud?.tacticalMentality === 'DEFENSIVE'
                      ? 'bg-sky-500/25 border-sky-400/70 text-sky-200'
                      : 'bg-[#0B1A13]/90 border-white/20 text-stone-200 hover:bg-white/15'
                }`}
              >
                {TACTICAL_MENTALITY_LABELS[hud?.tacticalMentality ?? 'BALANCED'].short}
              </button>
            )}
        </div>

        <div className="pointer-events-auto flex items-center gap-2 rounded-xl bg-[#0B1A13]/90 border border-white/15 px-2.5 py-1">
          {hud?.trainingDrill === 'FREE' ? (
            <>
              <div className="flex items-center gap-1.5">
                <TeamCrest kit={hud?.homeKit ?? activeHomeTeam} size={22} />
                <span className="font-display text-sm font-bold tracking-wide text-stone-200 hidden sm:inline">
                  {(hud?.homeKit ?? activeHomeTeam).shortName}
                </span>
              </div>
              <span className="h-4 w-px bg-white/15 mx-0.5" aria-hidden="true" />
              <div className="flex items-center gap-1.5 font-display text-base sm:text-lg font-extrabold leading-none tabular-nums text-[#F5B700]">
                <span>{hud?.trainingGoals ?? hud?.homeScore ?? 0}</span>
                <span className="text-[10px] font-bold uppercase tracking-wider text-stone-300">
                  {(hud?.trainingGoals ?? hud?.homeScore ?? 0) === 1 ? 'gol' : 'gols'}
                </span>
              </div>
            </>
          ) : (
            <>
              <div className="flex items-center gap-1.5">
                <TeamCrest kit={hud?.homeKit ?? activeHomeTeam} size={22} />
                <span className="font-display text-sm font-bold tracking-wide text-stone-200 hidden sm:inline">
                  {(hud?.homeKit ?? activeHomeTeam).shortName}
                </span>
              </div>

              <div className="flex items-center gap-1.5 font-display text-xl sm:text-2xl font-extrabold leading-none tabular-nums text-white">
                <span>{hud?.homeScore ?? 0}</span>
                <span className="text-stone-500 text-base">-</span>
                <span>{hud?.awayScore ?? 0}</span>
              </div>

              <div className="flex items-center gap-1.5">
                <span className="font-display text-sm font-bold tracking-wide text-stone-200 hidden sm:inline">
                  {(hud?.awayKit ?? activeAwayTeam).shortName}
                </span>
                <TeamCrest kit={hud?.awayKit ?? activeAwayTeam} size={22} />
              </div>
            </>
          )}

          <span className="h-4 w-px bg-white/15 mx-0.5" aria-hidden="true" />

          <div className="flex items-center gap-1.5 min-w-[66px] justify-center">
            <span className="text-[10px] font-extrabold tracking-wider text-stone-300 uppercase">
              {hud?.trainingDrill
                ? 'CT'
                : hud?.isOvertime
                  ? 'PR'
                  : hud?.phase === 'HALFTIME'
                    ? 'INT'
                    : hud?.half === 2
                      ? '2ºT'
                      : '1ºT'}
            </span>
            <span
              className={`font-display text-base sm:text-lg font-bold tabular-nums ${
                hud?.isOvertime ? 'text-[#F5B700]' : 'text-stone-100'
              }`}
            >
              {hud?.trainingDrill
                ? TRAINING_DRILL_OPTIONS.find((d) => d.id === hud.trainingDrill)?.shortLabel ?? 'Livre'
                : hud?.isOvertime
                  ? 'GO'
                  : hud?.matchClock ?? '00:00'}
            </span>
          </div>
        </div>

        <div className="pointer-events-auto flex items-center justify-end gap-1">
          <button
            type="button"
            onClick={toggleTimeOfDay}
            title={`Período: ${TIME_OF_DAY_LABELS[timeOfDay]}`}
            aria-label={`Trocar período: ${TIME_OF_DAY_LABELS[timeOfDay]}`}
            className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg border border-white/15 bg-[#0B1A13]/88 text-stone-200 hover:bg-white/15 transition-colors cursor-pointer"
          >
            {timeOfDay === 'DAY' ? (
              <Sun className="w-4 h-4 text-amber-300" />
            ) : timeOfDay === 'SUNSET' ? (
              <Sunset className="w-4 h-4 text-orange-400" />
            ) : (
              <Moon className="w-4 h-4 text-sky-200" />
            )}
          </button>
          <button
            type="button"
            onClick={cycleWeather}
            title={`Clima: ${WEATHER_LABELS[weather]}`}
            aria-label={`Trocar clima: ${WEATHER_LABELS[weather]}`}
            className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg border border-white/15 bg-[#0B1A13]/88 text-stone-200 hover:bg-white/15 transition-colors cursor-pointer"
          >
            {weather === 'CLEAR' ? (
              <CloudSun className="w-4 h-4 text-emerald-300" />
            ) : weather === 'RAIN' ? (
              <CloudRain className="w-4 h-4 text-sky-400" />
            ) : (
              <Snowflake className="w-4 h-4 text-white" />
            )}
          </button>
          <button
            type="button"
            onClick={cycleCameraPreset}
            title={`Câmera: ${CAMERA_LABELS[cameraPreset]}`}
            aria-label={`Trocar câmera: ${CAMERA_LABELS[cameraPreset]}`}
            className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg border border-white/15 bg-[#0B1A13]/88 text-stone-200 hover:bg-white/15 transition-colors cursor-pointer"
          >
            <Camera className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={cycleTouchMode}
            title={`Controles de toque: ${touchModeLabel}`}
            aria-label={`Controles de toque: ${touchModeLabel}`}
            className={`min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg border transition-colors cursor-pointer ${
              showTouchControls
                ? 'border-[#F5B700]/70 bg-[#F5B700]/22 text-[#F5B700]'
                : 'border-white/15 bg-[#0B1A13]/88 text-stone-300 hover:text-white'
            }`}
          >
            <Gamepad2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={toggleMute}
            aria-label={muted ? 'Ativar som' : 'Desativar som'}
            className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg border border-white/15 bg-[#0B1A13]/88 text-stone-200 hover:bg-white/15 transition-colors cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={handleTogglePause}
            aria-label="Pausar jogo"
            className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg border border-white/15 bg-[#0B1A13]/88 text-stone-200 hover:bg-white/15 transition-colors cursor-pointer"
          >
            <Pause className="w-4 h-4" />
          </button>
        </div>
      </header>
      )}

      {/* Live 2D Pitch Radar Minimap (top-left, unobstructed & zero backdrop-blur) */}
      {screen === 'PLAYING' &&
        hud?.radar &&
        !hud.goalBanner &&
        !hud.cardBanner &&
        !hud.offsideBanner &&
        hud.phase !== 'INTRO' &&
        hud.phase !== 'HALFTIME' && (
          <div className="pointer-events-none fixed top-12 left-2.5 z-20 pt-safe pl-safe sm:top-14 sm:left-4">
            <FieldMinimap
              ballX={hud.radar.ballX}
              ballZ={hud.radar.ballZ}
              players={hud.radar.players}
              homeColor={(hud.homeKit ?? activeHomeTeam).primary}
              awayColor={(hud.awayKit ?? activeAwayTeam).primary}
              homeShort={(hud.homeKit ?? activeHomeTeam).shortName}
              awayShort={(hud.awayKit ?? activeAwayTeam).shortName}
            />
          </div>
        )}

      {/* Active player name, number, power bar & stamina strip at bottom-center */}
      {screen === 'PLAYING' &&
        hud?.controlledName &&
        !hud.goalBanner &&
        !hud.cardBanner &&
        !hud.offsideBanner &&
        hud.phase !== 'INTRO' && (
        <div className="pointer-events-none fixed inset-x-0 bottom-2 z-20 flex flex-col items-center gap-1.5 pb-safe">
          {(hud.shotCharge ?? 0) > 0.02 && (
            <div className="flex flex-col items-center gap-0.5 rounded-md bg-[#0B1A13]/88 border border-white/15 px-2.5 py-1">
              <span
                className={`text-[10px] font-bold uppercase tracking-wider leading-none ${
                  hud.isChipCharge
                    ? 'text-rose-300'
                    : hud.isFinesseCharge
                      ? 'text-cyan-300'
                      : hud.isCrossCharge
                        ? 'text-emerald-300'
                        : hud.isLoftedThroughCharge
                          ? 'text-cyan-300'
                          : 'text-white/90'
                }`}
              >
                {hud.chargeKind === 'PASS'
                  ? hud.isCrossCharge
                    ? 'Cruzamento'
                    : 'Passe'
                  : hud.chargeKind === 'LOB'
                    ? hud.isLoftedThroughCharge
                      ? 'Enfiada por Cima'
                      : 'Enfiada'
                    : hud.isChipCharge
                      ? 'Cavadinha'
                      : hud.isFinesseCharge
                        ? 'Chute Colocado'
                        : 'Chute'}
              </span>
              <div className="relative h-2 w-28 sm:w-32 rounded-full bg-white/15 overflow-hidden">
                {(hud.isFinesseCharge || hud.isCrossCharge || hud.isChipCharge) && (
                  <span
                    aria-hidden="true"
                    className={`pointer-events-none absolute inset-y-0 left-[30%] w-[46%] border-x border-white/60 ${
                      hud.isChipCharge
                        ? 'bg-rose-300/15'
                        : hud.isCrossCharge
                          ? 'bg-emerald-300/15'
                          : 'bg-cyan-300/15'
                    }`}
                  />
                )}
                <div
                  style={{ width: `${Math.round(Math.min(1, hud.shotCharge) * 100)}%` }}
                  className={`relative h-full transition-none ${
                    hud.chargeKind === 'PASS'
                      ? hud.isCrossCharge
                        ? hud.shotCharge > 0.8
                          ? 'bg-red-500'
                          : hud.shotCharge >= 0.28
                            ? 'bg-emerald-400'
                            : 'bg-amber-400'
                        : 'bg-sky-400'
                      : hud.chargeKind === 'LOB'
                        ? hud.isLoftedThroughCharge
                          ? 'bg-cyan-400'
                          : 'bg-lime-400'
                        : hud.isChipCharge
                          ? hud.shotCharge > 0.76
                            ? 'bg-red-500'
                            : 'bg-rose-400'
                          : hud.isFinesseCharge
                            ? hud.shotCharge > 0.78
                              ? 'bg-red-500'
                              : hud.shotCharge >= 0.3
                                ? 'bg-cyan-400'
                                : 'bg-amber-400'
                            : hud.shotCharge > 0.78
                              ? 'bg-red-500'
                              : hud.shotCharge > 0.45
                                ? 'bg-orange-400'
                                : 'bg-[#F5B700]'
                  }`}
                />
              </div>
            </div>
          )}
          <div className="flex flex-col items-center gap-1 rounded-lg bg-[#0B1A13]/82 border border-white/10 px-3 py-1">
            <div className="flex items-center gap-1.5">
              <span className="font-display text-xs sm:text-sm font-bold tracking-wider uppercase text-white leading-none tabular-nums">
                #{hud.controlledNumber} {hud.controlledName}
              </span>
              {hud.secondManPressActive && (
                <span className="rounded bg-amber-400 px-1 py-0.5 text-[9px] font-black uppercase text-[#0B1A13] leading-none">
                  2º Marc
                </span>
              )}
              {hud.offsideTrapActive && (
                <span className="rounded bg-sky-400 px-1 py-0.5 text-[9px] font-black uppercase text-[#0B1A13] leading-none">
                  Linha
                </span>
              )}
            </div>
            <div className="h-1 w-16 rounded-full bg-white/15 overflow-hidden">
              <div
                style={{ width: `${Math.round((hud.stamina ?? 1) * 100)}%` }}
                className={`h-full transition-none ${
                  (hud.stamina ?? 1) < 0.25 ? 'bg-rose-500' : 'bg-[#F5B700]'
                }`}
              />
            </div>
            {hud.teammateStamina && hud.teammateStamina.length > 1 && (
              <div className="flex items-end gap-0.5 pt-0.5" aria-label="Fôlego do time">
                {hud.teammateStamina.map((tm) => (
                  <div
                    key={tm.id}
                    title={`#${tm.number}: ${Math.round(tm.stamina * 100)}%`}
                    className={`relative w-2 rounded-xs bg-white/15 overflow-hidden ${
                      tm.isControlled ? 'h-2 ring-1 ring-white' : 'h-1.5 opacity-80'
                    }`}
                  >
                    <div
                      style={{ height: `${Math.round(Math.max(0.08, tm.stamina) * 100)}%` }}
                      className={`absolute inset-x-0 bottom-0 transition-none ${
                        tm.stamina < 0.28
                          ? 'bg-rose-500'
                          : tm.stamina < 0.58
                            ? 'bg-amber-400'
                            : 'bg-emerald-400'
                      }`}
                    />
                  </div>
                ))}
              </div>
            )}
          </div>
          {!showTouchControls &&
            (!hud.trainingDrill || hud.trainingDrill === 'MATCH_11V11') &&
            !hud.starMode &&
            !hud.controlledHasBall &&
            hud.phase === 'LIVE' && (
              <div className="text-[10px] font-bold tracking-wide text-stone-300/85 bg-[#0B1A13]/75 border border-white/10 rounded px-2 py-0.5">
                [N] 2º Marcador · [O] Linha Imped.
              </div>
            )}
        </div>
      )}

      {/* Transient advantage badge & phase hint */}
      {screen === 'PLAYING' &&
        hud?.advantageActive &&
        !hud.goalBanner &&
        !hud.cardBanner &&
        !hud.offsideBanner &&
        hud.phase !== 'INTRO' && (
          <div className="pointer-events-none fixed inset-x-0 top-12 sm:top-14 z-30 flex justify-center">
            <div className="rounded-lg bg-emerald-950/92 border border-emerald-400/75 px-3 py-0.5 font-display text-sm sm:text-base font-extrabold uppercase tracking-wider text-emerald-300">
              Vantagem
            </div>
          </div>
        )}

      {/* Training drill live counter */}
      {screen === 'PLAYING' &&
        hud?.trainingDrill &&
        hud.trainingDrill !== 'MATCH_11V11' &&
        hud.trainingDrill !== 'FREE' &&
        !hud.goalBanner &&
        hud.phase !== 'INTRO' && (
          <div className="pointer-events-none fixed top-12 right-2.5 sm:top-14 sm:right-4 z-20 flex items-center gap-2 rounded-lg bg-[#0B1A13]/90 border border-[#F5B700]/45 px-2.5 py-1 text-[11px] font-bold tabular-nums text-stone-100">
            <span>
              Tent. <strong className="text-white">{hud.trainingAttempts ?? 0}</strong>
            </span>
            <span className="h-3 w-px bg-white/15" aria-hidden="true" />
            {hud.trainingDrill === 'PENALTY_DEFEND' ? (
              <span>
                Defesas <strong className="text-emerald-300">{hud.trainingSaves ?? 0}</strong>
              </span>
            ) : (
              <span>
                Gols <strong className="text-[#F5B700]">{hud.trainingGoals ?? 0}</strong>
              </span>
            )}
            {hud.trainingDrill === 'CORNER_BOTH' && (
              <>
                <span className="h-3 w-px bg-white/15" aria-hidden="true" />
                <span className="text-sky-300">
                  {hud.trainingCornerSide === -1 ? 'Esq.' : 'Dir.'}
                </span>
              </>
            )}
          </div>
        )}

      {/* Transient phase hint */}
      {screen === 'PLAYING' &&
        hud?.phaseHint &&
        !hud.advantageActive &&
        !hud.goalBanner &&
        !hud.cardBanner &&
        !hud.offsideBanner &&
        hud.phase !== 'INTRO' && (
        <div className="pointer-events-none fixed inset-x-0 top-12 sm:top-14 z-20 flex justify-center">
          <div className="rounded-lg bg-[#0B1A13]/85 border border-white/10 px-3 py-0.5 font-display text-base font-bold tracking-wide text-[#F5B700]">
            {hud.phaseHint}
          </div>
        </div>
      )}

      {/* Pre-match Intro Fade Curtain & Entrance Banner */}
      {screen === 'PLAYING' && hud?.phase === 'INTRO' && (
        <>
          <div
            className="pointer-events-none fixed inset-0 z-30 bg-black transition-opacity duration-100"
            style={{ opacity: Math.max(0, Math.min(1, hud.introFade ?? 0)) }}
          />
          <div className="fixed inset-x-0 bottom-3 z-40 flex justify-center px-3 pb-safe">
            <div className="animate-goal-pop pointer-events-auto flex items-center gap-3 sm:gap-5 rounded-2xl bg-[#0B1A13]/94 border border-[#F5B700]/75 px-4 sm:px-6 py-2.5 sm:py-3">
              <div className="flex items-center gap-2 shrink-0">
                <TeamCrest kit={hud.homeKit ?? activeHomeTeam} size={28} />
                <span className="font-display text-sm font-extrabold text-stone-400">×</span>
                <TeamCrest kit={hud.awayKit ?? activeAwayTeam} size={28} />
              </div>
              <div className="flex flex-col">
                <span className="text-[10px] font-black tracking-widest uppercase text-[#F5B700]">
                  {getCompetitionById(competitionId).name}
                </span>
                <span className="font-display text-xl sm:text-2xl font-extrabold italic tracking-tight text-white leading-none">
                  {hud.introStageTitle || 'ENTRADA EM CAMPO'}
                </span>
                <span className="mt-0.5 text-[11px] sm:text-xs font-semibold text-stone-300">
                  {hud.introStageSubtitle || `${(hud.homeKit ?? activeHomeTeam).name} × ${(hud.awayKit ?? activeAwayTeam).name}`}
                </span>
              </div>
              <button
                type="button"
                onClick={() => engineRef.current?.skipIntro()}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-xl bg-[#F5B700] text-[#0B1A13] font-display text-base font-extrabold uppercase tracking-wide hover:bg-[#ffc61a] active:scale-[0.97] transition-all cursor-pointer shrink-0"
              >
                <span>Pular</span>
                <SkipForward className="w-4 h-4 fill-current" />
              </button>
            </div>
          </div>
        </>
      )}

      {/* Goal celebration cutscene bar (bottom-anchored so center stays clear to watch 3D cutscene!) */}
      {screen === 'PLAYING' && hud?.goalBanner && (
        <div className="fixed inset-x-0 bottom-3 z-40 flex justify-center px-3 pb-safe">
          <div className="animate-goal-pop pointer-events-auto flex items-center gap-3 sm:gap-5 rounded-2xl bg-[#0B1A13]/92 border border-[#F5B700]/75 px-4 sm:px-6 py-2.5 sm:py-3">
            <div className="flex flex-col">
              <span className="font-display text-3xl sm:text-4xl font-extrabold italic tracking-tight text-[#F5B700] leading-none">
                {hud.goalBanner.goldenGoal ? 'GOL DE OURO!' : 'GOOOL!'}
              </span>
              <span className="mt-0.5 text-xs sm:text-sm font-bold text-white">
                {hud.goalBanner.scorer} · {hud.goalBanner.teamShort}
              </span>
              {hud.goalBanner.celebrationName && (
                <span className="text-[10px] sm:text-[11px] font-semibold text-stone-300 tabular-nums">
                  Comemoração #{hud.goalBanner.celebrationId}/50 · {hud.goalBanner.celebrationName}
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={() => engineRef.current?.skipCelebration()}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-xl bg-[#F5B700] text-[#0B1A13] font-display text-base font-extrabold uppercase tracking-wide hover:bg-[#ffc61a] active:scale-[0.97] transition-all cursor-pointer shrink-0"
            >
              <span>Pular</span>
              <SkipForward className="w-4 h-4 fill-current" />
            </button>
          </div>
        </div>
      )}

      {/* Halftime banner */}
      {screen === 'PLAYING' && hud?.phase === 'HALFTIME' && !subsModalSource && (
        <div className="fixed inset-x-0 bottom-4 z-40 flex justify-center px-3 pb-safe">
          <div className="animate-goal-pop pointer-events-auto flex items-center gap-3 sm:gap-5 rounded-2xl bg-[#0B1A13]/94 border border-[#F5B700]/75 px-4 sm:px-6 py-3">
            <div className="flex flex-col">
              <span className="font-display text-2xl sm:text-3xl font-extrabold italic tracking-tight text-[#F5B700] leading-none">
                Intervalo
              </span>
              <span className="mt-0.5 text-xs sm:text-sm font-bold text-white tabular-nums">
                45:00 · {(hud.homeKit ?? activeHomeTeam).shortName} {hud.homeScore} × {hud.awayScore}{' '}
                {(hud.awayKit ?? activeAwayTeam).shortName}
              </span>
            </div>
            {!hud.starMode && (!hud.trainingDrill || hud.trainingDrill === 'MATCH_11V11') && (
              <button
                type="button"
                onClick={() => openSubsModal('HALFTIME')}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-xl border border-emerald-400/55 bg-emerald-500/20 text-emerald-200 font-display text-sm sm:text-base font-extrabold uppercase tracking-wide hover:bg-emerald-500/30 transition-colors cursor-pointer shrink-0"
              >
                <Users className="w-4 h-4" />
                <span>Subs ({hud.subsRemaining ?? 5})</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => engineRef.current?.skipHalftime()}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-xl bg-[#F5B700] text-[#0B1A13] font-display text-base font-extrabold uppercase tracking-wide hover:bg-[#ffc61a] active:scale-[0.97] transition-all cursor-pointer shrink-0"
            >
              <span>2º Tempo</span>
              <SkipForward className="w-4 h-4 fill-current" />
            </button>
          </div>
        </div>
      )}

      {/* Yellow / Red Card 3D Cutscene Banner (bottom-anchored so center stays clear!) */}
      {screen === 'PLAYING' && hud?.cardBanner && (
        <div className="fixed inset-x-0 bottom-3 z-40 flex justify-center px-3 pb-safe">
          <div
            className={`animate-goal-pop pointer-events-auto flex items-center gap-3 sm:gap-5 rounded-2xl bg-[#0B1A13]/94 px-4 sm:px-6 py-2.5 sm:py-3 border ${
              hud.cardBanner.cardType === 'YELLOW' ? 'border-yellow-400/80' : 'border-red-500/85'
            }`}
          >
            {/* Stylized tilted referee card graphic */}
            <div className="relative flex items-center justify-center w-9 h-12 shrink-0">
              {hud.cardBanner.cardType === 'SECOND_YELLOW_RED' && (
                <div className="absolute -left-1 top-1 w-6 h-9 rounded-md bg-yellow-400 border border-yellow-200/70 -rotate-12 shadow-md" />
              )}
              <div
                className={`relative w-7 h-10 rounded-md border shadow-lg ${
                  hud.cardBanner.cardType === 'YELLOW'
                    ? 'bg-yellow-400 border-yellow-200/80 -rotate-6'
                    : 'bg-red-600 border-red-300/80 rotate-6'
                }`}
              />
            </div>

            <div className="flex flex-col">
              <span
                className={`font-display text-2xl sm:text-3xl font-extrabold italic tracking-tight leading-none ${
                  hud.cardBanner.cardType === 'YELLOW' ? 'text-yellow-400' : 'text-red-400'
                }`}
              >
                {hud.cardBanner.cardType === 'YELLOW'
                  ? 'CARTÃO AMARELO'
                  : hud.cardBanner.cardType === 'SECOND_YELLOW_RED'
                    ? '2º AMARELO → VERMELHO!'
                    : 'CARTÃO VERMELHO!'}
              </span>
              <span className="mt-0.5 text-xs sm:text-sm font-bold text-white">
                #{hud.cardBanner.playerNumber} {hud.cardBanner.playerName} · {hud.cardBanner.teamShort}
              </span>
              <span className="text-[10px] sm:text-[11px] font-semibold text-stone-300">
                {hud.cardBanner.isPenalty ? 'Pênalti marcado na área!' : 'Tiro livre direto'}
                {hud.cardBanner.cardType !== 'YELLOW' ? ' · Jogador expulso' : ''}
              </span>
            </div>

            <button
              type="button"
              onClick={() => engineRef.current?.skipCutscene()}
              className={`inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-xl font-display text-base font-extrabold uppercase tracking-wide active:scale-[0.97] transition-all cursor-pointer shrink-0 ${
                hud.cardBanner.cardType === 'YELLOW'
                  ? 'bg-yellow-400 text-[#0B1A13] hover:bg-yellow-300'
                  : 'bg-red-500 text-white hover:bg-red-400'
              }`}
            >
              <span>Pular</span>
              <SkipForward className="w-4 h-4 fill-current" />
            </button>
          </div>
        </div>
      )}

      {/* VAR Offside Replay Banner (bottom-anchored so 3D lines stay crystal clear!) */}
      {screen === 'PLAYING' && hud?.offsideBanner && (
        <div className="fixed inset-x-0 bottom-3 z-40 flex justify-center px-3 pb-safe">
          <div className="animate-goal-pop pointer-events-auto flex items-center gap-3 sm:gap-5 rounded-2xl bg-[#0B1A13]/94 border border-sky-400/75 px-4 sm:px-6 py-2.5 sm:py-3">
            <div className="flex flex-col">
              <div className="flex items-center gap-2">
                <span className="rounded bg-sky-500 px-1.5 py-0.5 text-[10px] font-black tracking-widest uppercase text-[#0B1A13]">
                  VAR REPLAY
                </span>
                <span className="font-display text-2xl sm:text-3xl font-extrabold italic tracking-tight text-sky-300 leading-none">
                  IMPEDIMENTO
                </span>
              </div>
              <span className="mt-0.5 text-xs sm:text-sm font-bold text-white">
                #{hud.offsideBanner.attackerNumber} {hud.offsideBanner.attackerName} ·{' '}
                {hud.offsideBanner.teamShort}
              </span>
              <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[10px] sm:text-[11px] font-semibold text-stone-300 tabular-nums">
                <span className="inline-flex items-center gap-1">
                  <span className="inline-block w-2.5 h-0.5 bg-sky-400" />
                  Linha Defesa
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="inline-block w-2.5 h-0.5 bg-red-500" />
                  Ataque (+{hud.offsideBanner.marginMeters.toFixed(2)}m)
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => engineRef.current?.skipCutscene()}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-xl bg-sky-400 text-[#0B1A13] font-display text-base font-extrabold uppercase tracking-wide hover:bg-sky-300 active:scale-[0.97] transition-all cursor-pointer shrink-0"
            >
              <span>Pular</span>
              <SkipForward className="w-4 h-4 fill-current" />
            </button>
          </div>
        </div>
      )}

      {/* PES Mobile Swipe-to-Draw Trajectory Overlay for Free Kicks & Penalties */}
      {screen === 'PLAYING' &&
        hud?.setPieceSwipeActive &&
        (hud.setPieceKind === 'FREE_KICK' || hud.setPieceKind === 'PENALTY') &&
        !hud.goalBanner &&
        !hud.cardBanner &&
        !hud.offsideBanner &&
        !subsModalSource && (
          <SwipeSetPieceOverlay engineRef={engineRef} kind={hud.setPieceKind} />
        )}

      {/* Penalty Defend Swipe-to-Dive Overlay */}
      {screen === 'PLAYING' &&
        hud?.isPenaltyDefend &&
        hud.phase === 'LIVE' &&
        !hud.goalBanner &&
        !hud.cardBanner &&
        !hud.offsideBanner &&
        !subsModalSource && <PenaltyDiveSwipeOverlay engineRef={engineRef} />}

      {/* Touch Controls (hidden during swipe set pieces, celebration, card/offside cutscenes, entrance intro & halftime) */}
      {screen === 'PLAYING' &&
        !hud?.setPieceSwipeActive &&
        !hud?.goalBanner &&
        !hud?.cardBanner &&
        !hud?.offsideBanner &&
        !subsModalSource &&
        hud?.phase !== 'INTRO' &&
        hud?.phase !== 'HALFTIME' && (
          <TouchControls
            engineRef={engineRef}
            hasBall={hud?.controlledHasBall ?? false}
            shotCharge={hud?.shotCharge ?? 0}
            chargeKind={hud?.chargeKind ?? null}
            isCrossCharge={hud?.isCrossCharge ?? false}
            isChipCharge={hud?.isChipCharge ?? false}
            isFinesseCharge={hud?.isFinesseCharge ?? false}
            isLoftedThroughCharge={hud?.isLoftedThroughCharge ?? false}
            canCallPass={hud?.canCallPass ?? false}
            isChargingShot={hud?.chargeKind === 'SHOT' && (hud?.shotCharge ?? 0) > 0.02}
            visible={showTouchControls}
            starMode={mode === 'STAR'}
            isPenaltyDefend={hud?.isPenaltyDefend ?? false}
            secondManPressActive={hud?.secondManPressActive ?? false}
            offsideTrapActive={hud?.offsideTrapActive ?? false}
          />
        )}

      {/* Pause Modal */}
      {screen === 'PAUSED' && !subsModalSource && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-3 sm:p-4 overflow-y-auto">
          <div className="w-full max-w-xs sm:max-w-sm max-h-[calc(100dvh-1.5rem)] overflow-y-auto overscroll-contain my-auto rounded-2xl bg-[#10231A] border border-white/15 p-4 sm:p-5 text-center space-y-3 sm:space-y-4 [scrollbar-width:thin] [scrollbar-color:#F5B700_rgba(255,255,255,0.12)] [&::-webkit-scrollbar]:w-2 [&::-webkit-scrollbar-track]:rounded-full [&::-webkit-scrollbar-track]:bg-white/10 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-[#F5B700]/80 hover:[&::-webkit-scrollbar-thumb]:bg-[#F5B700]">
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold italic text-white">
              Jogo Pausado
            </h2>

            {mode === 'CUP' && cupRun && (
              <p className="text-xs font-medium text-[#F5B700]">
                {getCompetitionById(cupRun.competitionId).name} · {CUP_STAGE_NAMES[cupRun.stage]}
              </p>
            )}

            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={handleTogglePause}
                className="btn-shine min-h-[44px] w-full rounded-xl bg-[#F5B700] font-display text-xl font-extrabold uppercase tracking-wide text-[#0B1A13] hover:bg-[#ffc61a] transition-colors cursor-pointer"
              >
                Continuar
              </button>
              {!hud?.starMode && (!hud?.trainingDrill || hud.trainingDrill === 'MATCH_11V11') && (
                <button
                  type="button"
                  onClick={() => openSubsModal('PAUSE')}
                  className="inline-flex items-center justify-center gap-2 min-h-[42px] w-full rounded-xl border border-sky-400/45 bg-sky-500/18 font-display text-lg font-extrabold uppercase tracking-wide text-sky-200 hover:bg-sky-500/28 transition-colors cursor-pointer"
                >
                  <Users className="w-4 h-4" />
                  <span>Substituições ({hud?.subsRemaining ?? 5})</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleEnterReplay}
                disabled={!(engineRef.current?.hasReplayData() ?? false)}
                className="inline-flex items-center justify-center gap-2 min-h-[42px] w-full rounded-xl border border-emerald-400/45 bg-emerald-500/18 font-display text-lg font-extrabold uppercase tracking-wide text-emerald-200 hover:bg-emerald-500/28 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                <Film className="w-4 h-4" />
                <span>Replay</span>
              </button>
              <button
                type="button"
                onClick={handleRematch}
                className="min-h-[42px] w-full rounded-xl bg-white/10 font-semibold text-sm text-white hover:bg-white/18 transition-colors cursor-pointer"
              >
                {mode === 'MASTER'
                  ? 'Voltar à Liga'
                  : mode === 'STAR'
                  ? 'Voltar ao Estrelato'
                  : mode === 'TRAINING'
                  ? 'Reiniciar Treino'
                  : 'Reiniciar Partida'}
              </button>
              {mode === 'TRAINING' && (
                <button
                  type="button"
                  onClick={() => {
                    sound.playTap();
                    engineRef.current?.dispose();
                    engineRef.current = null;
                    setScreen('TRAINING_HUB');
                  }}
                  className="min-h-[38px] w-full rounded-xl border border-[#F5B700]/40 bg-[#F5B700]/12 text-xs font-semibold text-[#F5B700] hover:bg-[#F5B700]/22 transition-colors cursor-pointer"
                >
                  Trocar Modalidade de Treino
                </button>
              )}
              {(!hud?.trainingDrill || hud.trainingDrill === 'MATCH_11V11') && (
                <div className="pt-1 space-y-1 text-left">
                  <span className="block text-[10px] font-semibold uppercase tracking-wider text-stone-400 text-center">
                    Mentalidade Tática (M)
                  </span>
                  <div className="grid grid-cols-3 gap-1 rounded-xl bg-black/35 p-1 border border-white/10">
                    {(['DEFENSIVE', 'BALANCED', 'ATTACKING'] as TacticalMentality[]).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => {
                          sound.playTap();
                          engineRef.current?.setTacticalMentality(m);
                        }}
                        className={`min-h-[32px] rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                          (hud?.tacticalMentality ?? 'BALANCED') === m
                            ? m === 'ATTACKING'
                              ? 'bg-rose-500 text-white'
                              : m === 'DEFENSIVE'
                                ? 'bg-sky-500 text-[#0B1A13]'
                                : 'bg-[#F5B700] text-[#0B1A13]'
                            : 'text-stone-300 hover:bg-white/10'
                        }`}
                      >
                        {TACTICAL_MENTALITY_LABELS[m].short}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <button
                type="button"
                onClick={cycleCameraPreset}
                className="min-h-[38px] w-full rounded-xl border border-white/12 text-xs text-stone-200 hover:bg-white/8 transition-colors cursor-pointer"
              >
                Câmera: {CAMERA_LABELS[cameraPreset]}
              </button>
              <div className="pt-1 space-y-1 text-left">
                <span className="block text-[10px] font-semibold uppercase tracking-wider text-stone-400 text-center">
                  Gráficos
                </span>
                <div className="grid grid-cols-4 gap-1 rounded-xl bg-black/35 p-1 border border-white/10">
                  {(['ULTRA', 'HIGH', 'MEDIUM', 'LOW'] as GraphicsQuality[]).map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => {
                        sound.playTap();
                        setGraphicsQuality(q);
                      }}
                      className={`min-h-[32px] rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                        graphicsQuality === q
                          ? 'bg-[#F5B700] text-[#0B1A13]'
                          : 'text-stone-300 hover:bg-white/10'
                      }`}
                    >
                      {GRAPHICS_LABELS[q]}
                    </button>
                  ))}
                </div>
              </div>
              <button
                type="button"
                onClick={handleReturnToMenu}
                className="min-h-[38px] w-full text-xs text-stone-400 hover:text-white transition-colors cursor-pointer"
              >
                Voltar ao Menu
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Real 3D Team Substitutions Modal (Halftime or Pause) */}
      {subsModalSource && subsRoster && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/78 p-3 overflow-y-auto">
          <div className="w-full max-w-2xl rounded-2xl bg-[#10231A] border border-white/15 p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-2xl sm:text-3xl font-extrabold italic text-white leading-none">
                  Substituições · {(hud?.homeKit ?? activeHomeTeam).shortName}
                </h2>
                <p className="mt-1 text-xs text-stone-300">
                  {selectedStarterId !== null
                    ? 'Escolha um reserva descansado (100% fôlego) para entrar em campo'
                    : 'Selecione um titular cansado ou amarelado para substituir'}
                </p>
              </div>
              <div className="rounded-xl bg-black/35 border border-[#F5B700]/40 px-3 py-1.5 text-xs font-extrabold text-[#F5B700] tabular-nums shrink-0">
                {subsRoster.subsRemaining} rest.
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[58vh] overflow-y-auto pr-0.5">
              {/* Em Campo */}
              <div className="space-y-1.5">
                <span className="block text-[10px] font-bold uppercase tracking-wider text-stone-400">
                  Em Campo ({subsRoster.starters.length})
                </span>
                <div className="space-y-1">
                  {subsRoster.starters.map((st) => {
                    const isSelected = selectedStarterId === st.id;
                    const disabled = st.redCard || !subsRoster.canSubstitute;
                    return (
                      <button
                        key={st.id}
                        type="button"
                        disabled={disabled}
                        onClick={() => {
                          sound.playTap();
                          setSelectedStarterId(isSelected ? null : st.id);
                        }}
                        className={`w-full flex items-center justify-between gap-2 rounded-xl border px-2.5 py-2 text-left transition-colors ${
                          disabled
                            ? 'opacity-45 cursor-not-allowed border-white/10 bg-black/20'
                            : isSelected
                              ? 'border-[#F5B700] bg-[#F5B700]/18 cursor-pointer'
                              : 'border-white/12 bg-black/30 hover:bg-white/10 cursor-pointer'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="w-7 text-center rounded bg-white/10 py-0.5 text-[10px] font-extrabold text-stone-200 shrink-0">
                            {st.role}
                          </span>
                          <span className="text-xs font-bold text-white truncate">
                            #{st.number} {st.name}
                          </span>
                          {st.yellowCards > 0 && !st.redCard && (
                            <span className="inline-block w-2.5 h-3.5 rounded-xs bg-yellow-400 shrink-0" title="Cartão Amarelo" />
                          )}
                          {st.redCard && (
                            <span className="inline-block w-2.5 h-3.5 rounded-xs bg-red-500 shrink-0" title="Expulso" />
                          )}
                          {st.subbedIn && (
                            <span className="rounded bg-emerald-500/25 px-1 text-[9px] font-bold text-emerald-300 shrink-0">
                              ENTROU
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <div className="h-1.5 w-12 rounded-full bg-white/15 overflow-hidden">
                            <div
                              style={{ width: `${Math.round(st.stamina * 100)}%` }}
                              className={`h-full ${
                                st.stamina < 0.3
                                  ? 'bg-rose-500'
                                  : st.stamina < 0.6
                                    ? 'bg-amber-400'
                                    : 'bg-emerald-400'
                              }`}
                            />
                          </div>
                          <span className="w-7 text-right text-[10px] font-bold tabular-nums text-stone-300">
                            {Math.round(st.stamina * 100)}%
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Banco de Reservas */}
              <div className="space-y-1.5">
                <span className="block text-[10px] font-bold uppercase tracking-wider text-stone-400">
                  Banco de Reservas ({subsRoster.bench.length})
                </span>
                <div className="space-y-1">
                  {subsRoster.bench.map((res) => {
                    const ready = selectedStarterId !== null && subsRoster.canSubstitute;
                    return (
                      <button
                        key={res.index}
                        type="button"
                        disabled={!ready}
                        onClick={() => handleConfirmSubstitution(res.index)}
                        className={`w-full flex items-center justify-between gap-2 rounded-xl border px-2.5 py-2 text-left transition-colors ${
                          ready
                            ? 'border-emerald-400/55 bg-emerald-500/15 hover:bg-emerald-500/28 cursor-pointer'
                            : 'border-white/10 bg-black/25 opacity-60 cursor-not-allowed'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="w-7 text-center rounded bg-emerald-500/20 py-0.5 text-[10px] font-extrabold text-emerald-300 shrink-0">
                            {res.roleGroup}
                          </span>
                          <span className="text-xs font-bold text-white truncate">
                            #{res.number} {res.name}
                          </span>
                        </div>
                        <span className="text-[10px] font-extrabold text-emerald-300 shrink-0">
                          {ready ? 'Entrar →' : '100%'}
                        </span>
                      </button>
                    );
                  })}
                  {subsRoster.bench.length === 0 && (
                    <p className="rounded-xl border border-white/10 bg-black/25 p-3 text-xs text-stone-400 text-center">
                      Todos os reservas disponíveis já entraram em campo.
                    </p>
                  )}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
              {subsModalSource === 'HALFTIME' ? (
                <>
                  <button
                    type="button"
                    onClick={() => closeSubsModal(false)}
                    className="min-h-[40px] px-4 rounded-xl bg-white/10 text-xs font-bold text-white hover:bg-white/18 transition-colors cursor-pointer"
                  >
                    Voltar ao Intervalo
                  </button>
                  <button
                    type="button"
                    onClick={() => closeSubsModal(true)}
                    className="inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-xl bg-[#F5B700] font-display text-base font-extrabold uppercase tracking-wide text-[#0B1A13] hover:bg-[#ffc61a] transition-colors cursor-pointer"
                  >
                    <span>Iniciar 2º Tempo</span>
                    <SkipForward className="w-4 h-4 fill-current" />
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => closeSubsModal(false)}
                  className="min-h-[40px] px-5 rounded-xl bg-[#F5B700] font-display text-base font-extrabold uppercase tracking-wide text-[#0B1A13] hover:bg-[#ffc61a] transition-colors cursor-pointer"
                >
                  Concluir
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* PES-Style Interactive Replay Mode */}
      {screen === 'REPLAY' && replayState && (
        <ReplayHud
          engineRef={engineRef}
          state={replayState}
          hudHidden={replayHudHidden}
          onToggleHudHidden={() => setReplayHudHidden((v) => !v)}
          onExit={handleExitReplay}
        />
      )}

      {/* Match Over Summary */}
      {screen === 'MATCH_OVER' && lastStats && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/78 p-3 overflow-y-auto">
          <div className="w-full max-w-lg rounded-2xl bg-[#10231A] border border-white/15 p-4 sm:p-5 space-y-3 my-auto">
            <div className="flex items-center justify-between gap-3">
              <div>
                {mode === 'CUP' && cupRun?.won ? (
                  <h2 className="font-display text-3xl font-extrabold italic text-[#F5B700] flex items-center gap-2">
                    <Trophy className="w-7 h-7" />
                    Campeão!
                  </h2>
                ) : (
                  <h2
                    className={`font-display text-3xl font-extrabold italic ${
                      isWin ? 'text-[#F5B700]' : isDraw ? 'text-stone-100' : 'text-rose-400'
                    }`}
                  >
                    {mode === 'CUP' && cupRun?.eliminated
                      ? 'Eliminado'
                      : isWin
                      ? 'Vitória!'
                      : isDraw
                      ? 'Empate'
                      : 'Derrota'}
                  </h2>
                )}
                <p className="text-[11px] text-stone-400">
                  {mode === 'CUP' && cupRun
                    ? `${getCompetitionById(cupRun.competitionId).name} · ${CUP_STAGE_NAMES[cupRun.stage]}`
                    : mode === 'MASTER'
                    ? `Master League · +€ ${lastBudgetGain}M`
                    : mode === 'STAR'
                    ? `Rumo ao Estrelato · +${lastXpGain} XP`
                    : `${currentComp.name} · Fim de jogo`}
                </p>
              </div>

              <div className="flex items-center gap-3">
                <TeamCrest kit={activeHomeTeam} size={36} />
                <div className="flex items-center gap-2 font-display text-4xl font-extrabold tabular-nums text-white leading-none">
                  <span>{lastStats.homeScore}</span>
                  <span className="text-stone-500 text-2xl">-</span>
                  <span>{lastStats.awayScore}</span>
                </div>
                <TeamCrest kit={activeAwayTeam} size={36} />
              </div>
            </div>

            {mode === 'STAR' && (
              <div className="grid grid-cols-4 gap-2 rounded-xl bg-black/30 border border-[#F5B700]/30 p-2 text-center tabular-nums text-xs">
                <div>
                  <div className="font-display text-xl font-extrabold text-[#F5B700]">
                    {lastStats.starRating.toFixed(1)}
                  </div>
                  <div className="text-[10px] text-stone-400">Nota</div>
                </div>
                <div>
                  <div className="font-display text-xl font-extrabold text-white">
                    {lastStats.starGoals}
                  </div>
                  <div className="text-[10px] text-stone-400">Gols</div>
                </div>
                <div>
                  <div className="font-display text-xl font-extrabold text-white">
                    {lastStats.starAssists}
                  </div>
                  <div className="text-[10px] text-stone-400">Assists</div>
                </div>
                <div>
                  <div className="font-display text-xl font-extrabold text-emerald-400">
                    +{lastXpGain}
                  </div>
                  <div className="text-[10px] text-stone-400">XP</div>
                </div>
              </div>
            )}

            <div className="border-t border-white/10 text-xs tabular-nums divide-y divide-white/8">
              <StatRow label="Posse" home={`${homePossPct}%`} away={`${awayPossPct}%`} />
              <StatRow label="Finalizações" home={lastStats.homeShots} away={lastStats.awayShots} />
              <StatRow
                label="No gol"
                home={lastStats.homeShotsOnTarget}
                away={lastStats.awayShotsOnTarget}
              />
              <StatRow label="Passes" home={lastStats.homePasses} away={lastStats.awayPasses} />
              <StatRow label="Faltas" home={lastStats.homeFouls} away={lastStats.awayFouls} />
              <StatRow label="Impedimentos" home={lastStats.homeOffsides} away={lastStats.awayOffsides} />
              <StatRow
                label="Cartões (Am/Vm)"
                home={`${lastStats.homeYellows}/${lastStats.homeReds}`}
                away={`${lastStats.awayYellows}/${lastStats.awayReds}`}
              />
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1">
              {mode === 'CUP' && cupRun && isWin && !cupRun.won && cupRun.stage < 2 ? (
                <button
                  type="button"
                  onClick={handleAdvanceCup}
                  className="btn-shine col-span-2 inline-flex items-center justify-center gap-2 min-h-[46px] rounded-xl bg-[#F5B700] font-display text-lg font-extrabold uppercase tracking-wide text-[#0B1A13] hover:bg-[#ffc61a] transition-colors cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>Avançar: {CUP_STAGE_NAMES[cupRun.stage + 1]}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleRematch}
                  className="btn-shine inline-flex items-center justify-center gap-2 min-h-[44px] rounded-xl bg-[#F5B700] font-display text-lg font-extrabold uppercase tracking-wide text-[#0B1A13] hover:bg-[#ffc61a] transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>
                    {mode === 'MASTER'
                      ? 'Voltar à Liga'
                      : mode === 'STAR'
                      ? 'Voltar ao Estrelato'
                      : mode === 'CUP' && (cupRun?.won || cupRun?.eliminated)
                      ? 'Abrir Copa'
                      : 'Revanche'}
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={handleReturnToMenu}
                className={`${
                  mode === 'CUP' && cupRun && isWin && !cupRun.won && cupRun.stage < 2
                    ? 'col-span-2'
                    : ''
                } min-h-[44px] rounded-xl bg-white/8 text-xs font-semibold text-stone-200 hover:bg-white/14 transition-colors cursor-pointer`}
              >
                Menu Principal
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}


function StatRow({
  label,
  home,
  away,
}: {
  label: string;
  home: string | number;
  away: string | number;
}) {
  return (
    <div className="grid grid-cols-3 items-center py-1.5">
      <span className="text-left font-semibold text-white">{home}</span>
      <span className="text-center text-[11px] text-stone-400">{label}</span>
      <span className="text-right font-semibold text-stone-300">{away}</span>
    </div>
  );
}
