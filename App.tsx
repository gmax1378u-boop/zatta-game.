// tslint:disable
/* eslint-disable */
import {
  ArrowLeft,
  ArrowRight,
  HelpCircle,
  Home,
  Info,
  Menu,
  Play,
  RotateCw,
  Settings,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  ACHIEVEMENTS,
  ASSETS_MANIFEST,
  BACKGROUND_MUSIC_URL,
  BOARD_THEMES,
  BoardTheme,
  DISPLAY_FONT,
  getConfig,
  MONO_FONT,
  SANS_FONT,
  ThemeId,
} from './constants';
import {
  formatNumber,
  formatTimerLocale,
  Lang,
  loadSavedLang,
  saveLang,
  TRANSLATIONS,
} from './i18n';
import {
  ArrowData,
  checkArrowExit,
  countDirectUnlocks,
  DIR_DELTAS,
  DIR_TO_RAD,
  findBestFreeHintArrow,
  getClearArrowIds,
  getDailyChallengeLevel,
  getExitInfo,
  getLevelById,
  getLevelSpec,
  getTodayDateKey,
  LevelDef,
  TOTAL_LEVELS,
  verifySampleLevels,
} from './levels';
import {
  ActiveExitAnim,
  ActiveRecoilAnim,
  BoardMetrics,
  computeBoardMetrics,
  getArrowGeometry,
  getCellRect,
  HintVisualState,
  hitTestArrow,
  Particle,
  renderBoard,
} from './renderBoard';
import {SpriteAnimationState, SpriteRenderer} from './SpriteRenderer';
import BackgroundMusic from './utils/BackgroundMusic';
import {
  createFixedStepper,
  gameAudio,
  GameState,
  MenuOverlay,
  prepareCanvas,
  useAssets,
  usePageVisibility,
} from './utils/helper';
import {
  usePlayground,
  usePlaygroundGameLifecycle,
  usePlaygroundResume,
  useRpc,
} from './utils/usePlayground';
import {
  browserIndexedDBStore,
  clearAllSavedProgress,
  cloneSaveData,
  computeProgressStats,
  loadInitialSaveSync,
  mergeSaveDataMonotonic,
  mirrorSaveToIndexedDB,
  reconcileSnapshots,
  roundBestTime,
  SaveData,
  writeLocalSaveSync,
} from './storage';

interface CustomWindow extends Window {
  canHandleBackKey?: boolean;
}

interface UndoEntry {
  removedId: string;
  prevScore: number;
}

type ActiveSubModal =
  | null
  | 'levels'
  | 'achievements'
  | 'themes'
  | 'settings'
  | 'howtoplay';

interface BoardSimState {
  level: LevelDef;
  isDaily: boolean;
  arrows: ArrowData[];
  removedIds: Set<string>;
  undoStack: UndoEntry[];
  mistakes: number;
  hintsUsedOnBoard: number;
  moves: number;
  movesLeft: number;
  moveLimit: number;
  elapsedSec: number;
  hoverId: string | null;
  pressedId: string | null;
  pressedTimer: number;
  keyboardFocusId: string | null;
  exitAnims: ActiveExitAnim[];
  recoilAnims: ActiveRecoilAnim[];
  particles: Particle[];
  hint: HintVisualState;
  timeSec: number;
  zoom: number;
  panX: number;
  panY: number;
  metrics: BoardMetrics;
  pendingFinish: boolean;
  pendingFinishTimer: number;
  pendingOutOfMoves: boolean;
  pendingOutOfMovesTimer: number;
  hintSparkAnim: SpriteAnimationState;
}

function createEmptyHint(): HintVisualState {
  return {
    tier: 0,
    targetId: null,
    unlocksCount: 0,
    pathCells: [],
    effectiveDir: null,
  };
}

function getYesterdayKey(date = new Date()): string {
  const prev = new Date(date.getTime() - 86400000);
  return getTodayDateKey(prev);
}

function computeStars(mistakes: number, hintsUsed: number): number {
  if (mistakes === 0 && hintsUsed === 0) return 3;
  const twoStarCap = getConfig('twoStarMaxMistakes') as number;
  if (mistakes <= twoStarCap && hintsUsed <= 1) return 2;
  return 1;
}

// Inline minimal vector icons
const UndoIcon = ({size = 18}: {size?: number}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.1"
    strokeLinecap="round"
    strokeLinejoin="round">
    <path d="M9 14L4 9l5-5" />
    <path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
  </svg>
);

const GridIcon = ({size = 17}: {size?: number}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round">
    <rect x="3" y="3" width="7" height="7" rx="1.5" />
    <rect x="14" y="3" width="7" height="7" rx="1.5" />
    <rect x="3" y="14" width="7" height="7" rx="1.5" />
    <rect x="14" y="14" width="7" height="7" rx="1.5" />
  </svg>
);

const CalendarIcon = ({size = 17}: {size?: number}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round">
    <rect x="3" y="4" width="18" height="17" rx="2.5" />
    <path d="M16 2v4M8 2v4M3 10h18" />
  </svg>
);

const PaletteIcon = ({size = 17}: {size?: number}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round">
    <circle cx="12" cy="12" r="9" />
    <circle cx="9" cy="10" r="1.2" fill="currentColor" />
    <circle cx="14.5" cy="9" r="1.2" fill="currentColor" />
    <circle cx="15.5" cy="14" r="1.2" fill="currentColor" />
  </svg>
);

const LockIcon = ({size = 14}: {size?: number}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.1"
    strokeLinecap="round"
    strokeLinejoin="round">
    <rect x="5" y="11" width="14" height="10" rx="2" />
    <path d="M8 11V7a4 4 0 0 1 8 0v4" />
  </svg>
);

const CheckIcon = ({size = 14}: {size?: number}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.5"
    strokeLinecap="round"
    strokeLinejoin="round">
    <path d="M20 6L9 17l-5-5" />
  </svg>
);

const GlobeIcon = ({size = 15}: {size?: number}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round">
    <circle cx="12" cy="12" r="9" />
    <path d="M3.6 9h16.8M3.6 15h16.8M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />
  </svg>
);

function createBoardSim(
  level: LevelDef,
  isDaily: boolean,
  vpW: number,
  vpH: number,
): BoardSimState {
  const safeLimit = Math.max(level.arrows.length + 2, level.moveLimit);
  return {
    level,
    isDaily,
    arrows: level.arrows.map((a) => ({
      ...a,
      cells: a.cells.map((c) => ({...c})),
    })),
    removedIds: new Set(),
    undoStack: [],
    mistakes: 0,
    hintsUsedOnBoard: 0,
    moves: 0,
    movesLeft: safeLimit,
    moveLimit: safeLimit,
    elapsedSec: 0,
    hoverId: null,
    pressedId: null,
    pressedTimer: 0,
    keyboardFocusId: null,
    exitAnims: [],
    recoilAnims: [],
    particles: [],
    hint: createEmptyHint(),
    timeSec: 0,
    zoom: 1,
    panX: 0,
    panY: 0,
    metrics: computeBoardMetrics(vpW, vpH, level.rows, level.cols, 1, 0, 0),
    pendingFinish: false,
    pendingFinishTimer: 0,
    pendingOutOfMoves: false,
    pendingOutOfMovesTimer: 0,
    hintSparkAnim: {currentAction: 'idle', currentFrame: 0, timer: 0},
  };
}

// 10 chapters of 100 levels each (1..1000)
const CHAPTER_COUNT = 10;
const CHAPTER_SIZE = 100;
const SUBPAGE_SIZE = 25;

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const canvasWrapRef = useRef<HTMLDivElement>(null);
  const stepperRef = useRef<ReturnType<typeof createFixedStepper>>();

  const defaultW = getConfig('baseCanvasWidth') as number;
  const defaultH = getConfig('baseCanvasHeight') as number;
  const canvasSizeRef = useRef({width: defaultW, height: defaultH});

  // --- SYNCHRONOUS SAVE HYDRATION (BEFORE ANY WRITE PATH OR MOUNT EFFECTS) ---
  const initialLoadRef = useRef<ReturnType<typeof loadInitialSaveSync> | null>(null);
  if (!initialLoadRef.current) {
    initialLoadRef.current = loadInitialSaveSync(undefined, loadSavedLang());
  }
  const [saveData, setSaveData] = useState<SaveData>(
    () => initialLoadRef.current!.data,
  );
  const saveRef = useRef<SaveData>(saveData);
  const hydratedRef = useRef<boolean>(true);
  const resetEpochRef = useRef<number>(0);
  const [storageOk, setStorageOk] = useState<boolean>(true);
  const storageWarnedRef = useRef<boolean>(false);

  // --- BILINGUAL LANGUAGE STATE (defaults to restored save / 'ar') ---
  const [lang, setLang] = useState<Lang>(
    () => initialLoadRef.current!.data.settings.language,
  );
  const langRef = useRef<Lang>(lang);
  langRef.current = lang;
  const t = TRANSLATIONS[lang];
  const isRtl = lang === 'ar';

  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }, [lang]);

  // --- TOAST NOTIFICATIONS (declared before commitSave for stable ref) ---
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const showToast = useCallback((msg: string) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToastMsg(msg);
    toastTimerRef.current = setTimeout(() => {
      setToastMsg(null);
      toastTimerRef.current = null;
    }, 3000);
  }, []);
  const showToastRef = useRef(showToast);
  showToastRef.current = showToast;

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  /**
   * Authoritative atomic save commit:
   * - Always computes against `saveRef.current` (never a stale React closure).
   * - Enforces monotonic merge so progress/stars/bestTimes/unlocks never downgrade.
   * - Writes synchronously to `localStorage` primary + rolling backup, then mirrors
   *   asynchronously to `IndexedDB`.
   */
  const commitSave = useCallback((updater: (prev: SaveData) => SaveData): SaveData => {
    if (!hydratedRef.current) return saveRef.current;
    const prev = saveRef.current;
    const draft = updater(cloneSaveData(prev));
    draft.savedAt = Math.max(Date.now(), prev.savedAt + 1);
    const next = mergeSaveDataMonotonic(prev, draft);
    saveRef.current = next;

    const writeRes = writeLocalSaveSync(next);
    if (!writeRes.localOk) {
      setStorageOk(false);
      if (!storageWarnedRef.current) {
        storageWarnedRef.current = true;
        showToastRef.current(TRANSLATIONS[langRef.current].storageErrorToast);
      }
    } else {
      setStorageOk(true);
    }

    void mirrorSaveToIndexedDB(next);
    setSaveData(next);
    return next;
  }, []);

  const setLanguage = useCallback(
    (next: Lang) => {
      gameAudio.playCrispClick();
      setLang(next);
      langRef.current = next;
      saveLang(next);
      commitSave((prev) => ({
        ...prev,
        settings: {...prev.settings, language: next},
      }));
    },
    [commitSave],
  );

  const toggleLanguage = useCallback(() => {
    setLanguage(langRef.current === 'ar' ? 'en' : 'ar');
  }, [setLanguage]);

  const fmt = useCallback((n: number) => formatNumber(n, lang), [lang]);

  // Multi-touch pinch/pan gesture tracking (zero React re-renders during drag!)
  const activePointersRef = useRef<Map<number, {x: number; y: number}>>(new Map());
  const gestureRef = useRef<{
    isDragging: boolean;
    startX: number;
    startY: number;
    startPanX: number;
    startPanY: number;
    lastPinchDist: number;
    suppressTapUntil: number;
  }>({
    isDragging: false,
    startX: 0,
    startY: 0,
    startPanX: 0,
    startPanY: 0,
    lastPinchDist: 0,
    suppressTapUntil: 0,
  });

  // --- PLAYGROUND SDK INTEGRATION ---
  const {sdk, isReady} = usePlayground();
  const [exitChat] = useRpc<Record<string, unknown>, void>('ExitChat');

  // --- ASSETS ---
  const {assets, isReady: assetsReady} = useAssets(ASSETS_MANIFEST);
  const isPageVisible = usePageVisibility();

  // --- AUDIO STATE (derived authoritatively from saveData.settings) ---
  const sfxMuted = !saveData.settings.sfxEnabled;
  const musicMuted = !saveData.settings.musicEnabled;

  useEffect(() => {
    gameAudio.setVolume(getConfig('defaultSfxVolume') as number);
    gameAudio.setMuted(!saveRef.current.settings.sfxEnabled);
  }, []);

  useEffect(() => {
    gameAudio.setMuted(!saveData.settings.sfxEnabled);
  }, [saveData.settings.sfxEnabled]);

  // --- ASYNC INDEXEDDB RECONCILIATION ON MOUNT ---
  useEffect(() => {
    let cancelled = false;
    const mountEpoch = resetEpochRef.current;
    const loadMeta = initialLoadRef.current;
    const mountSource = loadMeta?.source ?? 'default';
    const corruptedPrimary = loadMeta?.corruptedPrimary ?? false;

    if (loadMeta?.recovered) {
      showToastRef.current(TRANSLATIONS[langRef.current].progressRestoredToast);
    }

    browserIndexedDBStore
      .get()
      .then((remote) => {
        if (cancelled || mountEpoch !== resetEpochRef.current) return;
        const local = saveRef.current;
        if (remote) {
          const {merged, changed} = reconcileSnapshots(local, remote);
          if (changed || mountSource === 'default' || corruptedPrimary) {
            const shouldToast =
              (corruptedPrimary || mountSource === 'default') &&
              (merged.completedLevels.length > 0 ||
                merged.totalStars > 0 ||
                merged.highestUnlockedLevel > 1);
            saveRef.current = merged;
            setSaveData(merged);
            setLang(merged.settings.language);
            langRef.current = merged.settings.language;
            saveLang(merged.settings.language);
            gameAudio.setMuted(!merged.settings.sfxEnabled);
            const writeRes = writeLocalSaveSync(merged);
            setStorageOk(writeRes.localOk);
            void mirrorSaveToIndexedDB(merged);
            if (shouldToast) {
              showToastRef.current(
                TRANSLATIONS[merged.settings.language].progressRestoredToast,
              );
            }
            return;
          }
        }
        // Keep IDB mirror populated if local has meaningful progress
        if (
          local.savedAt > 0 ||
          local.completedLevels.length > 0 ||
          local.achievements.length > 0
        ) {
          void mirrorSaveToIndexedDB(local);
        }
      })
      .catch(() => {
        // Non-fatal: localStorage continues operating normally
      });

    return () => {
      cancelled = true;
    };
  }, []);

  // --- EXIT / SUSPEND FLUSH LISTENERS ---
  useEffect(() => {
    const flushSave = () => {
      if (!hydratedRef.current) return;
      const current = saveRef.current;
      if (
        current.savedAt > 0 ||
        current.completedLevels.length > 0 ||
        current.achievements.length > 0
      ) {
        writeLocalSaveSync(current);
        void mirrorSaveToIndexedDB(current);
      }
    };
    const onVisibilityChange = () => {
      if (document.hidden) flushSave();
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('pagehide', flushSave);
    window.addEventListener('beforeunload', flushSave);
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('pagehide', flushSave);
      window.removeEventListener('beforeunload', flushSave);
    };
  }, []);

  // --- SINGLE-PLAYER ASSIST TOGGLE (Off by default) ---
  const [assistOn, setAssistOn] = useState<boolean>(false);
  const assistOnRef = useRef(assistOn);
  assistOnRef.current = assistOn;

  // --- MENU / SUB-MODAL OVERLAYS ---
  const [isGameMenuOpen, setIsGameMenuOpen] = useState(false);
  const [outOfMoves, setOutOfMoves] = useState(false);
  const outOfMovesRef = useRef(false);
  outOfMovesRef.current = outOfMoves;
  const [subModal, setSubModal] = useState<ActiveSubModal>(null);
  const [showResetConfirm, setShowResetConfirm] = useState(false);

  // 1,000-level paginated Level Select state
  const [chapterIdx, setChapterIdx] = useState<number>(() =>
    Math.min(
      CHAPTER_COUNT - 1,
      Math.floor((saveData.highestUnlockedLevel - 1) / CHAPTER_SIZE),
    ),
  );
  const [subPageIdx, setSubPageIdx] = useState<number>(() =>
    Math.floor(((saveData.highestUnlockedLevel - 1) % CHAPTER_SIZE) / SUBPAGE_SIZE),
  );
  const [jumpInput, setJumpInput] = useState<string>('');

  const [zoomPct, setZoomPct] = useState<number>(100);
  const lastDisplayedSecRef = useRef<number>(-1);
  const [elapsedWholeSec, setElapsedWholeSec] = useState<number>(0);

  const timerStr = useMemo(
    () => formatTimerLocale(elapsedWholeSec, lang),
    [elapsedWholeSec, lang],
  );

  // --- VERIFICATION BADGE (fast sampled verification across 1..1000 on Settings open) ---
  const [verifyReport, setVerifyReport] = useState<{
    passed: number;
    total: number;
  } | null>(null);
  useEffect(() => {
    if (subModal === 'settings' && !verifyReport) {
      setVerifyReport(verifySampleLevels());
    }
  }, [subModal, verifyReport]);

  // --- SPRITE RENDERER FOR HINT SPARK ---
  const hintSparkRendererRef = useRef<SpriteRenderer | null>(null);
  if (!hintSparkRendererRef.current) {
    hintSparkRendererRef.current = new SpriteRenderer({
      idle: {
        imageUrl: ASSETS_MANIFEST.ui_hint_spark_idle,
        totalFrames: 16,
        frameWidth: 512,
        frameHeight: 512,
        fps: 8,
        loop: true,
        contentBox: {x: 40, y: 46, width: 432, height: 422},
        anchor: 'center',
      },
      other: {
        imageUrl: ASSETS_MANIFEST.ui_hint_spark_other,
        totalFrames: 16,
        frameWidth: 512,
        frameHeight: 512,
        fps: 10,
        loop: true,
        contentBox: {x: 40, y: 46, width: 432, height: 422},
        anchor: 'center',
      },
    });
  }

  // --- SANITIZED PROGRESS STATS (0..1000 cleared / 0..3000 stars) ---
  const progressStats = useMemo(
    () => computeProgressStats(saveData.levelStars),
    [saveData.levelStars],
  );
  const {clearedCount, totalStars} = progressStats;

  // --- ACTIVE THEME ---
  const activeTheme: BoardTheme = useMemo(() => {
    const found = BOARD_THEMES.find((th) => th.id === saveData.settings.activeThemeId);
    if (found && totalStars >= found.unlockStars) return found;
    return BOARD_THEMES[0];
  }, [saveData.settings.activeThemeId, totalStars]);
  const themeRef = useRef(activeTheme);
  themeRef.current = activeTheme;

  // --- HUD SUMMARY STATE ---
  const initialLvlObj = useMemo(() => getLevelById(1), []);
  const [hud, setHud] = useState({
    levelId: initialLvlObj.id,
    levelName: initialLvlObj.name,
    band: initialLvlObj.band,
    rows: initialLvlObj.rows,
    cols: initialLvlObj.cols,
    isDaily: false,
    cleared: 0,
    total: initialLvlObj.arrows.length,
    mistakes: 0,
    hintsUsed: 0,
    movesLeft: Math.max(initialLvlObj.arrows.length + 2, initialLvlObj.moveLimit),
    moveLimit: Math.max(initialLvlObj.arrows.length + 2, initialLvlObj.moveLimit),
    canUndo: false,
    earnedStars: 3,
    teachingTipKey: initialLvlObj.teachingTip ?? '',
    levelBonus: 0,
    bestTimeSec: null as number | null,
    isNewBestTime: false,
  });

  // --- BOARD SIMULATION REF ---
  const boardRef = useRef<BoardSimState>(
    createBoardSim(initialLvlObj, false, defaultW, defaultH),
  );

  // Do not remove: Playground save/resume
  const {initialLevel, initialScore, persistenceEnabled, autoStartPending} =
    usePlaygroundResume({
      isReady,
      assetsReady,
      onAutoStart: () => {
        if (gameStateRef.current.status === 'START') {
          initGame();
        }
      },
    });

  const startLevel = Math.min(Math.max(1, initialLevel), TOTAL_LEVELS);
  const startScore = Math.max(0, initialScore);

  const levelStartScoreRef = useRef(startScore);
  const prevLevelRef = useRef(startLevel);
  const runWonRef = useRef(false);

  const [gameState, setGameState] = useState<GameState>({
    status: 'START',
    score: startScore,
    level: startLevel,
    moves: 0,
  });

  const gameStateRef = useRef(gameState);
  gameStateRef.current = gameState;

  useEffect(() => {
    if (gameState.level !== prevLevelRef.current) {
      prevLevelRef.current = gameState.level;
      levelStartScoreRef.current = gameStateRef.current.score;
    }
  }, [gameState.level]);

  useEffect(() => {
    if (gameState.status === 'VICTORY') {
      runWonRef.current = true;
    }
  }, [gameState.status]);

  // Android / Host back key handshake
  useEffect(() => {
    const canHandleBackKey =
      gameState.status !== 'START' ||
      subModal !== null ||
      showResetConfirm ||
      isGameMenuOpen ||
      outOfMoves;
    (window as CustomWindow).canHandleBackKey = canHandleBackKey;
    if (window.parent && window.parent !== window) {
      window.parent.postMessage(
        {
          type: 'PLAYGROUND_CAN_HANDLE_BACK_KEY',
          value: canHandleBackKey,
        },
        '*',
      );
    }
  }, [gameState.status, subModal, showResetConfirm, isGameMenuOpen, outOfMoves]);

  // --- PLAYGROUND SDK SCORE & LIFECYCLE REPORTING ---
  usePlaygroundGameLifecycle(gameState, sdk);

  const syncHud = useCallback(
    (bonus = 0, bestTimeOverride?: {best: number | null; isNew: boolean}) => {
      const b = boardRef.current;
      const savedBest = b.isDaily
        ? null
        : (saveRef.current.bestTimes[b.level.id] ?? null);
      setHud({
        levelId: b.level.id,
        levelName: b.level.name,
        band: b.level.band,
        rows: b.level.rows,
        cols: b.level.cols,
        isDaily: b.isDaily,
        cleared: b.removedIds.size,
        total: b.level.arrows.length,
        mistakes: b.mistakes,
        hintsUsed: b.hintsUsedOnBoard,
        movesLeft: b.movesLeft,
        moveLimit: b.moveLimit,
        canUndo: b.undoStack.length > 0,
        earnedStars: computeStars(b.mistakes, b.hintsUsedOnBoard),
        teachingTipKey: b.level.teachingTip ?? '',
        levelBonus: bonus,
        bestTimeSec: bestTimeOverride ? bestTimeOverride.best : savedBest,
        isNewBestTime: bestTimeOverride ? bestTimeOverride.isNew : false,
      });
    },
    [],
  );

  const applyZoom = useCallback((nextZoom: number, resetPanIfOne = true) => {
    const b = boardRef.current;
    const clamped = Math.max(1, Math.min(3.5, nextZoom));
    b.zoom = clamped;
    if (clamped <= 1.01 && resetPanIfOne) {
      b.panX = 0;
      b.panY = 0;
      b.zoom = 1;
    }
    setZoomPct(Math.round(b.zoom * 100));
  }, []);

  const grantAchievement = useCallback(
    (id: string) => {
      const current = saveRef.current;
      if (current.achievements.includes(id)) return;
      const curLang = langRef.current;
      const textEntry = TRANSLATIONS[curLang].achText[id];
      const now = Date.now();
      commitSave((prev) => ({
        ...prev,
        achievements: prev.achievements.includes(id)
          ? prev.achievements
          : [...prev.achievements, id],
        achievementTimestamps:
          prev.achievementTimestamps[id] !== undefined
            ? prev.achievementTimestamps
            : {...prev.achievementTimestamps, [id]: now},
      }));
      if (textEntry) {
        gameAudio.playLevelUpStinger();
        showToast(TRANSLATIONS[curLang].unlockedAchToast(textEntry.title));
      }
    },
    [commitSave, showToast],
  );

  // --- START A BOARD ---
  const startBoard = useCallback(
    (
      levelDef: LevelDef,
      isDaily: boolean,
      scoreValue: number,
      opts?: {skipPersistLastPlayed?: boolean},
    ) => {
      const {width, height} = canvasSizeRef.current;
      boardRef.current = createBoardSim(levelDef, isDaily, width, height);
      activePointersRef.current.clear();
      gestureRef.current.isDragging = false;
      gestureRef.current.lastPinchDist = 0;
      setZoomPct(100);
      lastDisplayedSecRef.current = 0;
      setElapsedWholeSec(0);
      setIsGameMenuOpen(false);
      setOutOfMoves(false);
      setSubModal(null);
      setShowResetConfirm(false);

      const reportLevel = isDaily ? gameStateRef.current.level : levelDef.id;
      if (!isDaily) {
        levelStartScoreRef.current = scoreValue;
        prevLevelRef.current = levelDef.id;
        // Persist lastPlayedLevel ONLY when selecting/starting a level — never on restart!
        if (!opts?.skipPersistLastPlayed) {
          commitSave((prev) => {
            const safeUnlocked = Math.max(prev.highestUnlockedLevel, 1);
            const clampedPlayed = Math.max(1, Math.min(safeUnlocked, levelDef.id));
            if (prev.lastPlayedLevel === clampedPlayed) return prev;
            return {
              ...prev,
              lastPlayedLevel: clampedPlayed,
            };
          });
        }
      }
      runWonRef.current = false;

      setGameState({
        status: 'PLAYING',
        level: reportLevel,
        score: scoreValue,
        moves: 0,
      });
      syncHud(0);

      if (sdk) {
        sdk.startGame();
      }
    },
    [commitSave, sdk, syncHud],
  );

  const startRun = useCallback(
    (level: number, score: number, opts?: {skipPersistLastPlayed?: boolean}) => {
      const clamped = Math.max(1, Math.min(TOTAL_LEVELS, level));
      startBoard(getLevelById(clamped), false, score, opts);
    },
    [startBoard],
  );

  const initGame = useCallback(() => {
    if (persistenceEnabled && !runWonRef.current) {
      startRun(gameStateRef.current.level, levelStartScoreRef.current);
    } else {
      const cur = saveRef.current;
      const resumeLvl = Math.min(
        Math.max(1, cur.lastPlayedLevel || cur.highestUnlockedLevel),
        Math.max(1, cur.highestUnlockedLevel),
        TOTAL_LEVELS,
      );
      startRun(
        resumeLvl,
        resumeLvl === gameStateRef.current.level ? levelStartScoreRef.current : 0,
      );
    }
  }, [startRun, persistenceEnabled]);

  const resetGame = useCallback(() => {
    startRun(1, 0);
  }, [startRun]);

  const startDailyPuzzle = useCallback(() => {
    gameAudio.playCrispClick();
    startBoard(getDailyChallengeLevel(), true, gameStateRef.current.score);
  }, [startBoard]);

  // Auto-start when ?autoplay is in URL
  const hasAutoplayed = useRef(false);
  useEffect(() => {
    if (
      !hasAutoplayed.current &&
      new URLSearchParams(window.location.search).has('autoplay')
    ) {
      hasAutoplayed.current = true;
      startRun(1, 0);
    }
  }, [startRun]);

  // --- CELEBRATION PARTICLES ---
  const spawnVictoryConfetti = useCallback(() => {
    const b = boardRef.current;
    const {width, height} = canvasSizeRef.current;
    const palette = themeRef.current.arrowPalette;
    const count = saveRef.current.settings.reducedMotion ? 10 : 44;
    for (let i = 0; i < count; i += 1) {
      b.particles.push({
        x: width * (0.2 + Math.random() * 0.6),
        y: height * (0.25 + Math.random() * 0.28),
        vx: (Math.random() - 0.5) * 280,
        vy: -145 - Math.random() * 210,
        size: 3.5 + Math.random() * 4.5,
        alpha: 0.95,
        life: 1.4 + Math.random() * 0.9,
        maxLife: 2.3,
        color: palette[i % palette.length],
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 5,
        kind: i % 3 === 0 ? 'dash' : 'diamond',
      });
    }
  }, []);

  // --- COMPLETE BOARD LOGIC (SINGLE ATOMIC MONOTONIC SAVE COMMIT) ---
  const completeCurrentBoard = useCallback(() => {
    const b = boardRef.current;
    const curLang = langRef.current;
    const dict = TRANSLATIONS[curLang];
    const stars = computeStars(b.mistakes, b.hintsUsedOnBoard) as 1 | 2 | 3;
    const flawlessBonus =
      stars === 3 ? (getConfig('flawlessBonus') as number) : 0;
    const finalScore = gameStateRef.current.score + flawlessBonus;
    const elapsedRounded = roundBestTime(b.elapsedSec);

    spawnVictoryConfetti();
    gameAudio.playVictoryFanfare();

    const prevBestTime = b.isDaily
      ? null
      : (saveRef.current.bestTimes[b.level.id] ?? null);
    const isNewBestTime =
      !b.isDaily &&
      elapsedRounded !== null &&
      (prevBestTime === null || elapsedRounded < prevBestTime);

    let bonusHintMsg = '';
    const newlyUnlockedAchs: string[] = [];

    const committed = commitSave((prev) => {
      const prevStats = computeProgressStats(prev.levelStars);
      const nextStars = {...prev.levelStars};
      const nextCompleted = [...prev.completedLevels];
      const nextBestTimes = {...prev.bestTimes};
      let nextUnlocked = prev.highestUnlockedLevel;
      let nextReached = prev.highestLevelReached;
      let nextLastPlayed = prev.lastPlayedLevel;
      let nextHints = prev.hints;
      let nextDailyDate = prev.dailyCompletedDate;
      let nextStreak = prev.dailyStreak;
      let nextLastDaily = prev.lastDailyDate;
      const nextDailyDates = [...prev.completedDailyDates];
      let nextTotalClears = prev.totalClears + 1;
      const nextTotalMistakes = prev.totalMistakes + b.mistakes;
      const nextFlawless = prev.flawlessClears + (stars === 3 ? 1 : 0);

      if (b.isDaily) {
        const today = getTodayDateKey();
        if (!nextDailyDates.includes(today)) {
          nextDailyDates.push(today);
        }
        if (prev.dailyCompletedDate !== today) {
          nextDailyDate = today;
          const isConsecutive = prev.lastDailyDate === getYesterdayKey();
          nextStreak = isConsecutive ? prev.dailyStreak + 1 : 1;
          nextLastDaily = today;
          const bonus = isConsecutive ? 2 : 1;
          nextHints += bonus;
          bonusHintMsg = isConsecutive
            ? dict.bonusHintsDailyStreak(
                formatNumber(bonus, curLang),
                formatNumber(nextStreak, curLang),
              )
            : dict.bonusHintsDaily(formatNumber(bonus, curLang));
        }
      } else if (b.level.id >= 1 && b.level.id <= TOTAL_LEVELS) {
        const prevStar = nextStars[b.level.id] ?? 0;
        if (stars > prevStar) {
          nextStars[b.level.id] = stars;
        }
        if (!nextCompleted.includes(b.level.id)) {
          nextCompleted.push(b.level.id);
        }
        if (elapsedRounded !== null) {
          const prevBt = nextBestTimes[b.level.id];
          nextBestTimes[b.level.id] =
            prevBt && prevBt > 0
              ? Math.min(prevBt, elapsedRounded)
              : elapsedRounded;
        }

        nextUnlocked = Math.min(
          TOTAL_LEVELS,
          Math.max(prev.highestUnlockedLevel, b.level.id + 1),
        );
        nextReached = Math.max(prev.highestLevelReached, nextUnlocked);
        // Move Continue cursor forward to the next level immediately!
        nextLastPlayed = Math.min(TOTAL_LEVELS, b.level.id + 1);

        const nextStats = computeProgressStats(nextStars);
        nextTotalClears = Math.max(nextTotalClears, nextStats.clearedCount);

        const prevMilestones = Math.floor(prevStats.clearedCount / 10);
        const nextMilestones = Math.floor(nextStats.clearedCount / 10);
        if (nextMilestones > prevMilestones) {
          const reward = nextMilestones - prevMilestones;
          nextHints += reward;
          bonusHintMsg = dict.bonusHintsMilestone(formatNumber(reward, curLang));
        }
      }

      const updatedStats = computeProgressStats(nextStars);
      const nextAch = new Set(prev.achievements);
      const nextAchTs = {...prev.achievementTimestamps};
      const now = Date.now();
      const maybeUnlock = (achId: string) => {
        if (!nextAch.has(achId)) {
          nextAch.add(achId);
          nextAchTs[achId] = now;
          newlyUnlockedAchs.push(achId);
        }
      };

      maybeUnlock('first_clear');
      if (stars === 3) maybeUnlock('perfect_start');
      if (b.level.arrows.length >= 25 && b.mistakes === 0) {
        maybeUnlock('zero_mistake_marathon');
      }
      if (updatedStats.clearedCount >= 10) maybeUnlock('ten_cleared');
      if (updatedStats.threeStarCount >= 10) maybeUnlock('flawless_10');
      if (updatedStats.clearedCount >= 25) maybeUnlock('untangler_25');
      if (updatedStats.clearedCount >= 50) maybeUnlock('deep_thinker_50');
      if (updatedStats.clearedCount >= 75) maybeUnlock('knot_breaker_75');
      if (updatedStats.clearedCount >= 100) maybeUnlock('labyrinth_100');
      if (updatedStats.clearedCount >= 250) maybeUnlock('quarter_master');
      if (updatedStats.clearedCount >= 500) maybeUnlock('halfway_legend');
      if (updatedStats.totalStars >= 150) maybeUnlock('stars_150');
      if (b.isDaily) {
        maybeUnlock('daily_devotee');
        if (nextStreak >= 3) maybeUnlock('streak_3');
      }
      if (!b.isDaily && b.level.id === TOTAL_LEVELS) {
        maybeUnlock('grandmaster');
      }

      return {
        ...prev,
        highestUnlockedLevel: nextUnlocked,
        highestLevelReached: nextReached,
        lastPlayedLevel: nextLastPlayed,
        completedLevels: nextCompleted,
        levelStars: nextStars,
        totalStars: updatedStats.totalStars,
        bestTimes: nextBestTimes,
        hints: nextHints,
        dailyCompletedDate: nextDailyDate,
        dailyStreak: nextStreak,
        lastDailyDate: nextLastDaily,
        completedDailyDates: nextDailyDates,
        totalClears: nextTotalClears,
        totalMistakes: nextTotalMistakes,
        flawlessClears: nextFlawless,
        achievements: Array.from(nextAch),
        achievementTimestamps: nextAchTs,
      };
    });

    if (newlyUnlockedAchs.length > 0) {
      gameAudio.playLevelUpStinger();
      const firstTitle = dict.achText[newlyUnlockedAchs[0]]?.title;
      if (firstTitle) {
        showToast(
          bonusHintMsg
            ? `${dict.unlockedAchToast(firstTitle)} · ${bonusHintMsg}`
            : dict.unlockedAchToast(firstTitle),
        );
      } else if (bonusHintMsg) {
        showToast(bonusHintMsg);
      }
    } else if (bonusHintMsg) {
      showToast(bonusHintMsg);
    }

    const savedBest = b.isDaily
      ? null
      : (committed.bestTimes[b.level.id] ?? elapsedRounded);

    const isFinalCampaignLevel = !b.isDaily && b.level.id >= TOTAL_LEVELS;
    setGameState((prev) => ({
      ...prev,
      score: finalScore,
      status: isFinalCampaignLevel ? 'VICTORY' : 'LEVEL_COMPLETE',
    }));
    syncHud(flawlessBonus, {
      best: savedBest,
      isNew: isNewBestTime,
    });
  }, [commitSave, showToast, spawnVictoryConfetti, syncHud]);

  // --- HANDLE TAPPING AN HONEST ARROW POLYLINE ---
  const triggerArrowTap = useCallback(
    (arrow: ArrowData) => {
      if (
        gameStateRef.current.status !== 'PLAYING' ||
        isGameMenuOpen ||
        subModal ||
        outOfMovesRef.current
      ) {
        return;
      }
      const b = boardRef.current;
      if (
        b.removedIds.has(arrow.id) ||
        b.pendingFinish ||
        b.pendingOutOfMoves ||
        b.movesLeft <= 0
      ) {
        return;
      }
      if (
        b.recoilAnims.some(
          (r) => r.arrowId === arrow.id && r.elapsed < r.duration * 0.65,
        )
      ) {
        return;
      }

      b.pressedId = arrow.id;
      b.pressedTimer = 0.14;

      const activeArrows = b.arrows.filter((a) => !b.removedIds.has(a.id));
      const exitInfo = getExitInfo(arrow);
      const check = checkArrowExit(
        arrow,
        activeArrows,
        b.removedIds,
        b.level.rows,
        b.level.cols,
      );

      // Both valid exits and blocked mistake taps deduct 1 move!
      b.moves += 1;
      b.movesLeft = Math.max(0, b.movesLeft - 1);

      if (check.clear) {
        const unlockedNow = countDirectUnlocks(
          b.arrows,
          b.removedIds,
          arrow.id,
          b.level.rows,
          b.level.cols,
        );
        if (unlockedNow >= 4) {
          grantAchievement('chain_unlocker');
        }

        b.undoStack.push({
          removedId: arrow.id,
          prevScore: gameStateRef.current.score,
        });

        b.removedIds.add(arrow.id);
        b.recoilAnims = b.recoilAnims.filter((r) => r.arrowId !== arrow.id);
        b.hint = createEmptyHint();

        if (b.keyboardFocusId === arrow.id) {
          const remaining = b.arrows.filter((a) => !b.removedIds.has(a.id));
          b.keyboardFocusId = remaining[0]?.id ?? null;
        }

        gameAudio.playConfirmSelect();

        const cellStep = b.metrics.cellSize;
        const bodyCells = Math.max(1, exitInfo.orderedCells.length - 1);
        const exitDistCells = check.pathCells.length + bodyCells + 1.85;
        const totalExitDistPx = exitDistCells * cellStep;
        const baseDur = getConfig('exitAnimDurationSec') as number;
        const scaledDur = Math.max(
          0.3,
          Math.min(0.76, baseDur * 0.65 + exitDistCells * 0.025),
        );

        b.exitAnims.push({
          arrow: {...arrow},
          orderedCells: exitInfo.orderedCells.map((c) => ({...c})),
          effectiveDir: check.effectiveDir,
          elapsed: 0,
          duration: scaledDur,
          totalExitDistPx,
        });

        const tipRect = getCellRect(b.metrics, check.exitCell.row, check.exitCell.col);
        const dirVec = DIR_DELTAS[check.effectiveDir];
        const pColor =
          themeRef.current.arrowPalette[
            arrow.colorIndex % themeRef.current.arrowPalette.length
          ] ?? '#38BDF8';
        if (!saveRef.current.settings.reducedMotion) {
          for (let i = 0; i < 6; i += 1) {
            b.particles.push({
              x: tipRect.cx + (Math.random() - 0.5) * cellStep * 0.25,
              y: tipRect.cy + (Math.random() - 0.5) * cellStep * 0.25,
              vx: dirVec.dc * (120 + Math.random() * 140),
              vy: dirVec.dr * (120 + Math.random() * 140),
              size: Math.max(1.2, Math.min(2.5, cellStep * 0.06)),
              alpha: 0.78,
              life: 0.32 + Math.random() * 0.18,
              maxLife: 0.5,
              color: pColor,
              rot: DIR_TO_RAD[check.effectiveDir],
              vrot: 0,
              kind: 'dash',
            });
          }
        }

        const pts = getConfig('scorePerArrow') as number;
        setGameState((prev) => ({
          ...prev,
          score: prev.score + pts,
          moves: b.moves,
        }));
        syncHud(0);

        if (b.removedIds.size >= b.level.arrows.length) {
          b.pendingFinish = true;
          b.pendingFinishTimer = saveRef.current.settings.reducedMotion ? 0.14 : 0.4;
        } else if (b.movesLeft === 0) {
          b.pendingOutOfMoves = true;
          b.pendingOutOfMovesTimer = saveRef.current.settings.reducedMotion ? 0.16 : 0.36;
        }
      } else {
        // BLOCKED: slide exact distance to contact point, flash warning red/orange, recoil!
        b.mistakes += 1;

        gameAudio.playTone({
          type: 'triangle',
          freq: 120,
          freqTo: 48,
          dur: 0.14,
          gain: 0.22,
        });
        try {
          navigator.vibrate?.(16);
        } catch {}

        const cellStep = b.metrics.cellSize;
        const geom = getArrowGeometry(cellStep);
        const clearCells = check.pathCells.length;
        const contactDistPx = Math.max(
          cellStep * 0.08,
          (clearCells + 1) * cellStep - geom.outerRimW * 0.5 - geom.tipForward,
        );
        const recoilDur = Math.max(
          0.32,
          Math.min(
            0.66,
            (getConfig('recoilDurationSec') as number) + clearCells * 0.036,
          ),
        );

        b.recoilAnims = b.recoilAnims.filter((r) => r.arrowId !== arrow.id);
        b.recoilAnims.push({
          arrowId: arrow.id,
          blockerId: check.blocker?.id ?? null,
          blockerCell: check.blockerCell ? {...check.blockerCell} : null,
          orderedCells: exitInfo.orderedCells.map((c) => ({...c})),
          effectiveDir: check.effectiveDir,
          contactDistPx,
          elapsed: 0,
          duration: recoilDur,
        });

        setGameState((prev) => ({
          ...prev,
          moves: b.moves,
        }));
        syncHud(0);

        if (b.movesLeft === 0 && b.removedIds.size < b.level.arrows.length) {
          b.pendingOutOfMoves = true;
          b.pendingOutOfMovesTimer = recoilDur + 0.08;
        }
      }
    },
    [grantAchievement, isGameMenuOpen, subModal, syncHud],
  );

  // --- UNDO (cleanly refunds 1 move, never exceeding moveLimit!) ---
  const handleUndo = useCallback(() => {
    if (gameStateRef.current.status !== 'PLAYING' || isGameMenuOpen || subModal) {
      return;
    }
    const b = boardRef.current;
    const last = b.undoStack.pop();
    if (!last) return;

    b.pendingFinish = false;
    b.pendingFinishTimer = 0;
    b.pendingOutOfMoves = false;
    b.pendingOutOfMovesTimer = 0;
    setOutOfMoves(false);

    b.removedIds.delete(last.removedId);
    b.exitAnims = b.exitAnims.filter((ex) => ex.arrow.id !== last.removedId);
    b.recoilAnims = [];
    b.hint = createEmptyHint();
    b.moves = Math.max(0, b.moves - 1);
    b.movesLeft = Math.min(b.moveLimit, b.movesLeft + 1);
    gameAudio.playCrispClick();

    setGameState((prev) => ({
      ...prev,
      score: last.prevScore,
      moves: b.moves,
    }));
    syncHud(0);
  }, [isGameMenuOpen, subModal, syncHud]);

  // --- RESTART (ISOLATED: resets active in-memory board ONLY, zero save mutations!) ---
  const handleRestartLevel = useCallback(() => {
    const b = boardRef.current;
    gameAudio.playCrispClick();
    if (b.isDaily) {
      startBoard(b.level, true, levelStartScoreRef.current, {
        skipPersistLastPlayed: true,
      });
    } else {
      startRun(b.level.id, levelStartScoreRef.current, {
        skipPersistLastPlayed: true,
      });
    }
  }, [startBoard, startRun]);

  // --- EXPLICIT CONFIRMED RESET PROGRESS ---
  const handleConfirmResetProgress = useCallback(async () => {
    gameAudio.playCrispClick();
    resetEpochRef.current += 1;
    const keepLang = langRef.current;
    const {fresh, localOk} = await clearAllSavedProgress(keepLang);
    saveRef.current = fresh;
    setSaveData(fresh);
    setStorageOk(localOk);
    storageWarnedRef.current = false;
    gameAudio.setMuted(false);
    setShowResetConfirm(false);
    setSubModal(null);
    setIsGameMenuOpen(false);
    setOutOfMoves(false);
    setChapterIdx(0);
    setSubPageIdx(0);
    levelStartScoreRef.current = 0;
    prevLevelRef.current = 1;
    runWonRef.current = false;
    setGameState({
      status: 'START',
      score: 0,
      level: 1,
      moves: 0,
    });
    showToast(TRANSLATIONS[keepLang].progressResetToast);
  }, [showToast]);

  // --- THREE-TIER HONEST COUNTED HINT SYSTEM ---
  const handleHint = useCallback(() => {
    if (
      gameStateRef.current.status !== 'PLAYING' ||
      isGameMenuOpen ||
      subModal ||
      outOfMovesRef.current
    ) {
      return;
    }
    const b = boardRef.current;
    if (
      b.pendingFinish ||
      b.pendingOutOfMoves ||
      b.removedIds.size >= b.level.arrows.length
    ) {
      return;
    }

    // Upgrading the already-purchased active hint (Tier 1 -> 2 -> 3) is free!
    if (b.hint.tier > 0 && b.hint.targetId && !b.removedIds.has(b.hint.targetId)) {
      const target = b.arrows.find((a) => a.id === b.hint.targetId);
      if (target) {
        const active = b.arrows.filter((a) => !b.removedIds.has(a.id));
        if (b.hint.tier === 1) {
          const evalRes = checkArrowExit(
            target,
            active,
            b.removedIds,
            b.level.rows,
            b.level.cols,
          );
          b.hint = {
            ...b.hint,
            tier: 2,
            pathCells: evalRes.pathCells,
            effectiveDir: evalRes.effectiveDir,
          };
          gameAudio.playHoverMicroTone();
          syncHud(0);
          return;
        }
        if (b.hint.tier === 2) {
          const best = findBestFreeHintArrow(
            b.arrows,
            b.removedIds,
            b.level.rows,
            b.level.cols,
          );
          const keyArrow = best
            ? b.arrows.find((a) => a.id === best.id) ?? target
            : target;
          const evalRes = checkArrowExit(
            keyArrow,
            active,
            b.removedIds,
            b.level.rows,
            b.level.cols,
          );
          b.hint = {
            tier: 3,
            targetId: keyArrow.id,
            unlocksCount: best?.unlocks ?? 0,
            pathCells: evalRes.pathCells,
            effectiveDir: evalRes.effectiveDir,
          };
          gameAudio.playCoinPickup();
          syncHud(0);
          return;
        }
        gameAudio.playHoverMicroTone();
        return;
      }
    }

    if (saveRef.current.hints <= 0) {
      showToast(TRANSLATIONS[langRef.current].noHintsToast);
      gameAudio.playErrorBuzz();
      return;
    }

    const best = findBestFreeHintArrow(
      b.arrows,
      b.removedIds,
      b.level.rows,
      b.level.cols,
    );
    const clearNow = getClearArrowIds(
      b.arrows,
      b.removedIds,
      b.level.rows,
      b.level.cols,
    );
    const targetId = best?.id ?? clearNow[0] ?? null;
    if (!targetId) return;

    commitSave((prev) => ({
      ...prev,
      hints: Math.max(0, prev.hints - 1),
    }));
    b.hintsUsedOnBoard += 1;
    b.hint = {
      tier: 1,
      targetId,
      unlocksCount: best?.unlocks ?? 0,
      pathCells: [],
      effectiveDir: null,
    };
    b.hintSparkAnim = {currentAction: 'other', currentFrame: 0, timer: 0};
    gameAudio.playHoverMicroTone();
    syncHud(0);
  }, [commitSave, isGameMenuOpen, showToast, subModal, syncHud]);

  const handleQuitToMenu = useCallback(() => {
    setIsGameMenuOpen(false);
    setOutOfMoves(false);
    setSubModal(null);
    setGameState((prev) => ({...prev, status: 'START'}));
  }, []);

  const handleNextLevel = useCallback(() => {
    gameAudio.playCrispClick();
    const b = boardRef.current;
    if (b.isDaily) {
      handleQuitToMenu();
      return;
    }
    const nextId = Math.min(TOTAL_LEVELS, b.level.id + 1);
    startRun(nextId, gameStateRef.current.score);
  }, [handleQuitToMenu, startRun]);

  // --- LEVEL SELECT JUMP TO LEVEL HANDLER ---
  const navigateToLevelPage = useCallback((lvlId: number) => {
    const ch = Math.min(
      CHAPTER_COUNT - 1,
      Math.max(0, Math.floor((lvlId - 1) / CHAPTER_SIZE)),
    );
    const sp = Math.min(
      CHAPTER_SIZE / SUBPAGE_SIZE - 1,
      Math.max(0, Math.floor(((lvlId - 1) % CHAPTER_SIZE) / SUBPAGE_SIZE)),
    );
    setChapterIdx(ch);
    setSubPageIdx(sp);
  }, []);

  const handleJumpSubmit = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      const parsed = Math.floor(Number(jumpInput.trim()));
      const curLang = langRef.current;
      const dict = TRANSLATIONS[curLang];
      if (!Number.isFinite(parsed) || parsed < 1 || parsed > TOTAL_LEVELS) {
        showToast(dict.jumpInvalidToast(formatNumber(TOTAL_LEVELS, curLang)));
        gameAudio.playErrorBuzz();
        return;
      }
      navigateToLevelPage(parsed);
      if (parsed > saveRef.current.highestUnlockedLevel) {
        showToast(
          dict.jumpLockedToast(
            formatNumber(saveRef.current.highestUnlockedLevel, curLang),
          ),
        );
        gameAudio.playErrorBuzz();
        return;
      }
      gameAudio.playCrispClick();
      setJumpInput('');
      startRun(parsed, 0);
    },
    [jumpInput, navigateToLevelPage, showToast, startRun],
  );

  // --- RESIZE OBSERVER ---
  useEffect(() => {
    const el = canvasWrapRef.current;
    if (!el) return;
    const measure = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 10 && rect.height > 10) {
        canvasSizeRef.current = {
          width: Math.round(rect.width),
          height: Math.round(rect.height),
        };
      }
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    window.addEventListener('resize', measure);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [assetsReady]);

  // --- WHEEL ZOOM ---
  const handleCanvasWheel = useCallback(
    (e: React.WheelEvent<HTMLCanvasElement>) => {
      if (
        gameStateRef.current.status !== 'PLAYING' ||
        isGameMenuOpen ||
        subModal ||
        outOfMovesRef.current
      ) {
        return;
      }
      e.preventDefault();
      const b = boardRef.current;
      const factor = e.deltaY < 0 ? 1.16 : 0.86;
      applyZoom(b.zoom * factor);
    },
    [applyZoom, isGameMenuOpen, subModal],
  );

  // --- POINTER INTERACTION: Direct Tap + Two-Finger Pinch + Drag-to-Pan ---
  const handleCanvasPointerDown = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      if (
        gameStateRef.current.status !== 'PLAYING' ||
        isGameMenuOpen ||
        subModal ||
        outOfMovesRef.current
      ) {
        return;
      }
      try {
        if (e.currentTarget.isConnected) {
          e.currentTarget.setPointerCapture(e.pointerId);
        }
      } catch {}

      activePointersRef.current.set(e.pointerId, {x: e.clientX, y: e.clientY});
      const b = boardRef.current;
      const g = gestureRef.current;

      if (activePointersRef.current.size === 2) {
        const pts = Array.from(activePointersRef.current.values());
        g.lastPinchDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        g.isDragging = true;
        g.suppressTapUntil = performance.now() + 260;
        return;
      }

      if (activePointersRef.current.size === 1) {
        g.isDragging = false;
        g.startX = e.clientX;
        g.startY = e.clientY;
        g.startPanX = b.panX;
        g.startPanY = b.panY;
        g.lastPinchDist = 0;

        const rect = e.currentTarget.getBoundingClientRect();
        const px = e.clientX - rect.left;
        const py = e.clientY - rect.top;
        const hit = hitTestArrow(px, py, b.metrics, b.arrows, b.removedIds);
        b.hoverId = hit?.id ?? null;
      }
    },
    [isGameMenuOpen, subModal],
  );

  const handleCanvasPointerMove = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (
        gameStateRef.current.status !== 'PLAYING' ||
        isGameMenuOpen ||
        subModal ||
        outOfMovesRef.current
      ) {
        boardRef.current.hoverId = null;
        return;
      }
      const b = boardRef.current;
      const g = gestureRef.current;

      if (activePointersRef.current.has(e.pointerId)) {
        activePointersRef.current.set(e.pointerId, {x: e.clientX, y: e.clientY});
      }

      if (activePointersRef.current.size >= 2) {
        const pts = Array.from(activePointersRef.current.values());
        const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        if (g.lastPinchDist > 12 && dist > 12) {
          applyZoom(b.zoom * (dist / g.lastPinchDist));
        }
        g.lastPinchDist = dist;
        g.isDragging = true;
        g.suppressTapUntil = performance.now() + 260;
        return;
      }

      if (activePointersRef.current.size === 1 && b.zoom > 1.01) {
        const dx = e.clientX - g.startX;
        const dy = e.clientY - g.startY;
        if (!g.isDragging && Math.hypot(dx, dy) > 8) {
          g.isDragging = true;
        }
        if (g.isDragging) {
          b.panX = g.startPanX + dx;
          b.panY = g.startPanY + dy;
          g.suppressTapUntil = performance.now() + 180;
          return;
        }
      }

      const rect = e.currentTarget.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      const hit = hitTestArrow(px, py, b.metrics, b.arrows, b.removedIds);
      b.hoverId = hit?.id ?? null;
    },
    [applyZoom, isGameMenuOpen, subModal],
  );

  const handleCanvasPointerUp = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      const wasActive = activePointersRef.current.has(e.pointerId);
      const countBefore = activePointersRef.current.size;
      activePointersRef.current.delete(e.pointerId);

      try {
        if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch {}

      const g = gestureRef.current;
      if (activePointersRef.current.size === 0) {
        const shouldTap =
          wasActive &&
          countBefore === 1 &&
          !g.isDragging &&
          performance.now() >= g.suppressTapUntil;
        g.isDragging = false;
        g.lastPinchDist = 0;

        if (
          shouldTap &&
          gameStateRef.current.status === 'PLAYING' &&
          !isGameMenuOpen &&
          !subModal &&
          !outOfMovesRef.current
        ) {
          const rect = e.currentTarget.getBoundingClientRect();
          const px = e.clientX - rect.left;
          const py = e.clientY - rect.top;
          const b = boardRef.current;
          const hit = hitTestArrow(px, py, b.metrics, b.arrows, b.removedIds);
          if (hit) {
            triggerArrowTap(hit);
          }
        }
      } else if (activePointersRef.current.size === 1) {
        const remaining = Array.from(activePointersRef.current.values())[0];
        g.startX = remaining.x;
        g.startY = remaining.y;
        g.startPanX = boardRef.current.panX;
        g.startPanY = boardRef.current.panY;
        g.lastPinchDist = 0;
      }
    },
    [isGameMenuOpen, subModal, triggerArrowTap],
  );

  const handleCanvasPointerLeave = useCallback(() => {
    if (activePointersRef.current.size === 0) {
      boardRef.current.hoverId = null;
    }
  }, []);

  // --- KEYBOARD SHORTCUTS ---
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const activeEl = document.activeElement;
      const inInput =
        activeEl instanceof HTMLElement &&
        activeEl.matches('input, textarea, select');
      const key = e.key;

      if (key === 'Escape' || e.code === 'Escape') {
        if (e.repeat) return;
        e.preventDefault();
        if (showResetConfirm) {
          setShowResetConfirm(false);
          return;
        }
        if (subModal !== null) {
          setSubModal(null);
          return;
        }
        if (isGameMenuOpen) {
          setIsGameMenuOpen(false);
          return;
        }
        if (outOfMovesRef.current) {
          handleQuitToMenu();
          return;
        }
        if (gameStateRef.current.status === 'PLAYING') {
          setIsGameMenuOpen(true);
          return;
        }
        if (gameStateRef.current.status === 'START') {
          exitChat({}).catch(() => {});
          return;
        }
        handleQuitToMenu();
        return;
      }

      if (inInput) return;

      if (
        gameStateRef.current.status !== 'PLAYING' ||
        isGameMenuOpen ||
        subModal ||
        outOfMovesRef.current
      ) {
        return;
      }

      const lower = key.toLowerCase();
      if (lower === 'u' || key === 'Backspace') {
        e.preventDefault();
        handleUndo();
        return;
      }
      if (lower === 'r') {
        e.preventDefault();
        handleRestartLevel();
        return;
      }
      if (lower === 'h') {
        e.preventDefault();
        handleHint();
        return;
      }
      if (key === '+' || key === '=') {
        e.preventDefault();
        applyZoom(boardRef.current.zoom + 0.3);
        return;
      }
      if (key === '-' || key === '_') {
        e.preventDefault();
        applyZoom(boardRef.current.zoom - 0.3);
        return;
      }
      if (key === '0') {
        e.preventDefault();
        applyZoom(1, true);
        return;
      }

      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(key)) {
        const b = boardRef.current;
        const active = b.arrows.filter((a) => !b.removedIds.has(a.id));
        if (active.length === 0) return;
        e.preventDefault();
        if (!b.keyboardFocusId || !active.some((a) => a.id === b.keyboardFocusId)) {
          b.keyboardFocusId = active[0].id;
          return;
        }
        const cur = active.find((a) => a.id === b.keyboardFocusId)!;
        const targetDr = key === 'ArrowUp' ? -1 : key === 'ArrowDown' ? 1 : 0;
        const targetDc = key === 'ArrowLeft' ? -1 : key === 'ArrowRight' ? 1 : 0;
        let best: ArrowData | null = null;
        let bestScore = Infinity;
        for (const cand of active) {
          if (cand.id === cur.id) continue;
          const dr = cand.row - cur.row;
          const dc = cand.col - cur.col;
          const proj = dr * targetDr + dc * targetDc;
          if (proj <= 0) continue;
          const perp = Math.abs(dr * targetDc - dc * targetDr);
          const dist = proj + perp * 2.2;
          if (dist < bestScore) {
            bestScore = dist;
            best = cand;
          }
        }
        if (best) b.keyboardFocusId = best.id;
        return;
      }

      if (key === 'Enter' || key === ' ') {
        if (
          activeEl instanceof HTMLElement &&
          activeEl.matches('button:not([disabled])')
        ) {
          return;
        }
        const b = boardRef.current;
        if (b.keyboardFocusId) {
          const target = b.arrows.find(
            (a) => a.id === b.keyboardFocusId && !b.removedIds.has(a.id),
          );
          if (target) {
            e.preventDefault();
            triggerArrowTap(target);
          }
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    applyZoom,
    exitChat,
    handleHint,
    handleQuitToMenu,
    handleRestartLevel,
    handleUndo,
    isGameMenuOpen,
    showResetConfirm,
    subModal,
    triggerArrowTap,
  ]);

  // --- MAIN 60 FPS GAME LOOP ---
  const update = (dt: number) => {
    const b = boardRef.current;
    b.timeSec += dt;

    if (
      gameStateRef.current.status === 'PLAYING' &&
      !isGameMenuOpen &&
      !subModal &&
      !b.pendingFinish &&
      !outOfMovesRef.current
    ) {
      b.elapsedSec += dt;
      const wholeSec = Math.floor(b.elapsedSec);
      if (wholeSec !== lastDisplayedSecRef.current) {
        lastDisplayedSecRef.current = wholeSec;
        setElapsedWholeSec(wholeSec);
      }
    }

    if (hintSparkRendererRef.current) {
      b.hintSparkAnim = hintSparkRendererRef.current.getNextState(
        b.hintSparkAnim,
        dt,
      );
    }

    if (b.pressedTimer > 0) {
      b.pressedTimer = Math.max(0, b.pressedTimer - dt);
      if (b.pressedTimer === 0) b.pressedId = null;
    }

    for (let i = b.exitAnims.length - 1; i >= 0; i -= 1) {
      b.exitAnims[i].elapsed += dt;
      if (b.exitAnims[i].elapsed >= b.exitAnims[i].duration) {
        b.exitAnims.splice(i, 1);
      }
    }

    for (let i = b.recoilAnims.length - 1; i >= 0; i -= 1) {
      b.recoilAnims[i].elapsed += dt;
      if (b.recoilAnims[i].elapsed >= b.recoilAnims[i].duration) {
        b.recoilAnims.splice(i, 1);
      }
    }

    for (let i = b.particles.length - 1; i >= 0; i -= 1) {
      const p = b.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        b.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === 'diamond') {
        p.vy += 260 * dt;
        p.rot += p.vrot * dt;
      }
    }

    if (b.pendingFinish) {
      b.pendingFinishTimer -= dt;
      if (b.pendingFinishTimer <= 0) {
        b.pendingFinish = false;
        completeCurrentBoard();
      }
    } else if (b.pendingOutOfMoves) {
      b.pendingOutOfMovesTimer -= dt;
      if (b.pendingOutOfMovesTimer <= 0) {
        b.pendingOutOfMoves = false;
        if (b.movesLeft === 0 && b.removedIds.size < b.level.arrows.length) {
          gameAudio.playErrorBuzz();
          setOutOfMoves(true);
        }
      }
    }
  };

  const draw = (ctx: CanvasRenderingContext2D) => {
    const {width, height} = canvasSizeRef.current;
    prepareCanvas(ctx, width, height);
    const b = boardRef.current;
    const pressedScale = b.pressedTimer > 0 ? 0.94 : 1;
    const curLang = langRef.current;
    const dict = TRANSLATIONS[curLang];

    b.metrics = renderBoard({
      ctx,
      width,
      height,
      rows: b.level.rows,
      cols: b.level.cols,
      theme: themeRef.current,
      assets,
      arrows: b.arrows,
      removedIds: b.removedIds,
      hoverId: b.hoverId,
      pressedId: b.pressedId,
      pressedScale,
      keyboardFocusId: b.keyboardFocusId,
      clueClarity:
        saveRef.current.settings.clueClarity ||
        saveRef.current.settings.highContrast,
      assistOn: assistOnRef.current,
      reducedMotion: saveRef.current.settings.reducedMotion,
      timeSec: b.timeSec,
      zoom: b.zoom,
      panX: b.panX,
      panY: b.panY,
      exitAnims: b.exitAnims,
      recoilAnims: b.recoilAnims,
      particles: b.particles,
      hint: b.hint,
      hintSparkRenderer: hintSparkRendererRef.current,
      hintSparkAnim: b.hintSparkAnim,
      hintLabels: {
        clearExit: dict.canvasClearExit,
        keyMove: (n) => dict.canvasKeyMove(formatNumber(n, curLang)),
        freePath: dict.canvasFreePath,
      },
      getPreviewPath: (arrow) => {
        const active = b.arrows.filter((a) => !b.removedIds.has(a.id));
        const res = checkArrowExit(
          arrow,
          active,
          b.removedIds,
          b.level.rows,
          b.level.cols,
        );
        return {
          clear: res.clear,
          effectiveDir: res.effectiveDir,
          pathCells: res.pathCells,
        };
      },
    });
    b.panX = b.metrics.panX;
    b.panY = b.metrics.panY;
  };

  const updateRef = useRef(update);
  const drawRef = useRef(draw);
  updateRef.current = update;
  drawRef.current = draw;

  useEffect(() => {
    if (!isPageVisible) return;
    stepperRef.current = createFixedStepper(
      getConfig('stepMs') as number,
      getConfig('maxSubSteps') as number,
    );
    let raf = 0;
    const loop = (time: number) => {
      if (!isGameMenuOpen) {
        stepperRef.current?.(time, (dt) => updateRef.current(dt));
      }
      const ctx = canvasRef.current?.getContext('2d');
      if (ctx) drawRef.current(ctx);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [assetsReady, isGameMenuOpen, isPageVisible]);

  // --- MUSIC CONTROL ---
  const isMusicPlaying =
    assetsReady && !musicMuted && gameState.status !== 'START';

  const boardProgressPct =
    hud.total > 0 ? Math.min(100, (hud.cleared / hud.total) * 100) : 0;
  const campaignClearedPct = Math.min(
    100,
    Math.max(0, (clearedCount / TOTAL_LEVELS) * 100),
  );
  const remainingArrows = Math.max(0, hud.total - hud.cleared);
  const movesSlackLeft = hud.movesLeft - remainingArrows;
  const isMovesCritical = hud.movesLeft <= 2 || movesSlackLeft < 0;
  const isMovesLow = !isMovesCritical && (hud.movesLeft <= 4 || movesSlackLeft <= 2);

  const showZoomControls =
    gameState.status === 'PLAYING' &&
    !isGameMenuOpen &&
    !subModal &&
    !outOfMoves &&
    (hud.cols >= 8 || hud.rows >= 9 || zoomPct > 100);

  const todayKey = getTodayDateKey();
  const dailyDone = saveData.dailyCompletedDate === todayKey;
  const resumeTargetLevel = Math.min(
    Math.max(1, saveData.lastPlayedLevel || saveData.highestUnlockedLevel),
    Math.max(1, saveData.highestUnlockedLevel),
    TOTAL_LEVELS,
  );

  const teachingTipText = useMemo(() => {
    switch (hud.teachingTipKey) {
      case 'tipLevel1':
        return t.tipLevel1;
      case 'tipLevel2':
        return t.tipLevel2;
      case 'tipLevel11':
        return t.tipLevel11;
      case 'tipDaily':
        return t.tipDaily;
      default:
        return '';
    }
  }, [hud.teachingTipKey, t]);

  const frostedGlassStyle: React.CSSProperties = {
    backgroundColor: activeTheme.glassBg,
    borderColor: activeTheme.glassBorder,
    color: activeTheme.text,
    fontFamily: SANS_FONT,
  };

  const cardSurfaceStyle: React.CSSProperties = {
    backgroundColor: activeTheme.surface,
    borderColor: activeTheme.surfaceBorder,
    color: activeTheme.text,
    fontFamily: SANS_FONT,
    overflowWrap: 'break-word',
  };

  const primaryBtnStyle: React.CSSProperties = {
    backgroundColor: activeTheme.buttonBg,
    color: activeTheme.buttonText,
  };

  const subtleBtnStyle: React.CSSProperties = {
    backgroundColor: activeTheme.tileFill,
    borderColor: activeTheme.tileBorder,
    color: activeTheme.text,
  };

  // Current paginated 25-level slice for Level Select
  const chapterStart = chapterIdx * CHAPTER_SIZE + 1;
  const pageStart = chapterStart + subPageIdx * SUBPAGE_SIZE;
  const pageEnd = Math.min(TOTAL_LEVELS, pageStart + SUBPAGE_SIZE - 1);
  const pageBand = getLevelSpec(pageStart).band;
  const pageGridSample = getLevelSpec(pageStart);

  const BackChevron = isRtl ? ArrowRight : ArrowLeft;

  return (
    <div
      className="fixed inset-0 overflow-hidden touch-none flex flex-col select-none"
      dir={isRtl ? 'rtl' : 'ltr'}
      style={{
        backgroundColor: activeTheme.bg,
        color: activeTheme.text,
        fontFamily: SANS_FONT,
      }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=JetBrains+Mono:wght@500;600;700&family=Noto+Sans+Arabic:wght@400;500;600;700;800&family=Space+Grotesk:wght@600;700&display=swap');
        html, body { font-family: 'Noto Sans Arabic', 'DM Sans', system-ui, sans-serif; }
      `}</style>

      {/* Background Music */}
      <BackgroundMusic
        url={BACKGROUND_MUSIC_URL}
        isPlaying={isMusicPlaying}
        isMuted={musicMuted}
        volume={getConfig('defaultMusicVolume') as number}
      />

      {/* Loading State */}
      {!assetsReady && (
        <div
          className="absolute inset-0 z-50 flex flex-col items-center justify-center gap-3"
          style={{backgroundColor: activeTheme.bg, color: activeTheme.primary}}>
          <div
            className="w-10 h-10 rounded-full border-2 animate-spin"
            style={{
              borderColor: activeTheme.boardFrameBorder,
              borderTopColor: activeTheme.primary,
            }}
          />
          <div
            className="text-xs tracking-[0.18em] uppercase font-semibold"
            style={{fontFamily: SANS_FONT}}>
            {t.appTitle}
          </div>
        </div>
      )}

      {/* TOP COMPACT FROSTED-GLASS HUD HEADER */}
      {gameState.status === 'PLAYING' && (
        <header
          className="w-full max-w-full overflow-x-hidden flex flex-wrap items-center justify-between gap-x-1.5 gap-y-1 px-2 sm:px-3 py-1.5 shrink-0 z-10 border-b backdrop-blur-md"
          style={frostedGlassStyle}>
          <div className="flex flex-wrap items-center gap-1 sm:gap-1.5 min-w-0">
            <div
              className="px-1.5 py-0.5 rounded-md border text-[10px] sm:text-xs font-bold whitespace-nowrap"
              style={{
                borderColor: activeTheme.tileBorder,
                backgroundColor: activeTheme.tileFill,
                color: activeTheme.primary,
              }}>
              {hud.isDaily ? t.dailyShort : t.levelShort(fmt(hud.levelId))}
            </div>

            <span
              dir="ltr"
              className="text-[10px] sm:text-xs font-semibold whitespace-nowrap max-[460px]:hidden"
              style={{color: activeTheme.mutedText, fontFamily: MONO_FONT}}>
              {hud.cols}×{hud.rows}
            </span>

            {/* Prominent Counted Moves Pill */}
            <div
              className={`px-1.5 py-0.5 rounded-md border text-[10px] sm:text-xs font-bold whitespace-nowrap flex items-center gap-1 transition-colors ${
                isMovesCritical || isMovesLow ? 'animate-pulse' : ''
              }`}
              style={{
                borderColor: isMovesCritical
                  ? '#EF4444'
                  : isMovesLow
                    ? '#F59E0B'
                    : 'rgba(56, 189, 248, 0.45)',
                backgroundColor: isMovesCritical
                  ? 'rgba(239, 68, 68, 0.18)'
                  : isMovesLow
                    ? 'rgba(245, 158, 11, 0.16)'
                    : activeTheme.tileFill,
                color: isMovesCritical
                  ? '#FCA5A5'
                  : isMovesLow
                    ? '#FCD34D'
                    : '#7DD3FC',
              }}
              title={t.movesTooltip}>
              <span className="max-[400px]:hidden">{t.movesShort}:</span>
              <span dir="ltr" style={{fontFamily: SANS_FONT}}>
                {fmt(hud.movesLeft)}/{fmt(hud.moveLimit)}
              </span>
            </div>

            {/* Remaining / Total Progress Pill */}
            <div
              className="px-1.5 py-0.5 rounded-md border text-[10px] sm:text-xs font-semibold whitespace-nowrap flex items-center gap-1.5"
              style={{
                borderColor: activeTheme.tileBorder,
                backgroundColor: activeTheme.tileFill,
              }}
              title={t.remainingTooltip}>
              <span dir="ltr">
                {fmt(remainingArrows)}/{fmt(hud.total)}
              </span>
              <span
                className="inline-block w-8 h-1.5 rounded-full overflow-hidden max-[440px]:hidden"
                style={{backgroundColor: activeTheme.troughFill}}>
                <span
                  className="block h-full transition-all duration-300"
                  style={{
                    width: `${boardProgressPct}%`,
                    backgroundColor: activeTheme.primary,
                  }}
                />
              </span>
            </div>

            {/* Elapsed Timer Pill */}
            <div
              dir="ltr"
              className="px-1.5 py-0.5 rounded-md border text-[10px] sm:text-xs font-semibold whitespace-nowrap"
              style={{
                borderColor: activeTheme.tileBorder,
                backgroundColor: activeTheme.tileFill,
                color: activeTheme.text,
              }}>
              {timerStr}
            </div>

            {/* Live Star Threshold Pips */}
            <div
              className="px-1.5 py-0.5 rounded-md border flex items-center gap-0.5 whitespace-nowrap"
              style={{
                borderColor: activeTheme.tileBorder,
                backgroundColor: activeTheme.tileFill,
              }}
              aria-label={`${hud.earnedStars} ${t.starsLabel}`}>
              {[1, 2, 3].map((idx) => (
                <img
                  key={idx}
                  src={ASSETS_MANIFEST.ui_star_gold}
                  alt=""
                  className="w-3 h-3 sm:w-3.5 sm:h-3.5 object-contain transition-opacity"
                  style={{
                    opacity: idx <= hud.earnedStars ? 1 : 0.2,
                    filter: idx <= hud.earnedStars ? 'none' : 'grayscale(1)',
                  }}
                />
              ))}
            </div>

            {/* Mistakes Counter */}
            <div
              className="px-1.5 py-0.5 rounded-md border text-[10px] sm:text-xs font-semibold whitespace-nowrap max-[360px]:hidden"
              style={{
                borderColor:
                  hud.mistakes > 0 ? activeTheme.error : activeTheme.tileBorder,
                backgroundColor: activeTheme.tileFill,
                color:
                  hud.mistakes > 0 ? activeTheme.error : activeTheme.mutedText,
              }}>
              {fmt(hud.mistakes)}
              <span className="max-[420px]:hidden"> {t.missShort}</span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              gameAudio.playCrispClick();
              setIsGameMenuOpen(true);
            }}
            aria-label={t.menuBtn}
            className="shrink-0 min-w-[44px] min-h-[34px] px-2 py-1 rounded-lg border text-xs font-semibold flex items-center justify-center gap-1 transition-transform active:scale-95"
            style={subtleBtnStyle}>
            <Menu size={16} />
            <span className="max-[390px]:hidden">{t.menuBtn}</span>
          </button>
        </header>
      )}

      {/* MAIN PLAYFIELD CANVAS WRAPPER — explicitly LTR for strict 2D grid coordinates */}
      <div
        ref={canvasWrapRef}
        dir="ltr"
        className="flex-1 w-full min-h-0 relative flex items-center justify-center">
        {assetsReady && (
          <canvas
            ref={canvasRef}
            onWheel={handleCanvasWheel}
            onPointerMove={handleCanvasPointerMove}
            onPointerDown={handleCanvasPointerDown}
            onPointerUp={handleCanvasPointerUp}
            onPointerCancel={handleCanvasPointerUp}
            onLostPointerCapture={handleCanvasPointerUp}
            onPointerLeave={handleCanvasPointerLeave}
            style={{width: '100%', height: '100%', touchAction: 'none'}}
            className="block cursor-pointer"
          />
        )}

        {/* Discreet Frosted Zoom Badge for Large/Dense Boards */}
        {showZoomControls && (
          <div
            className="absolute top-2 right-2 z-10 flex items-center gap-1 px-1.5 py-1 rounded-xl border backdrop-blur-md shadow-md"
            style={{
              backgroundColor: activeTheme.glassBg,
              borderColor: activeTheme.glassBorder,
            }}>
            <button
              type="button"
              onClick={() => applyZoom(boardRef.current.zoom - 0.35)}
              disabled={zoomPct <= 100}
              aria-label={t.zoomOut}
              className="w-7 h-7 rounded-lg border text-sm font-bold flex items-center justify-center active:scale-95 disabled:opacity-35"
              style={subtleBtnStyle}>
              −
            </button>
            <button
              type="button"
              onClick={() => applyZoom(1, true)}
              aria-label={t.resetZoom}
              className="px-1.5 h-7 rounded-lg text-[10px] font-bold whitespace-nowrap"
              style={{
                fontFamily: MONO_FONT,
                color: zoomPct > 100 ? activeTheme.primary : activeTheme.mutedText,
              }}>
              {zoomPct}%
            </button>
            <button
              type="button"
              onClick={() => applyZoom(boardRef.current.zoom + 0.35)}
              disabled={zoomPct >= 350}
              aria-label={t.zoomIn}
              className="w-7 h-7 rounded-lg border text-sm font-bold flex items-center justify-center active:scale-95 disabled:opacity-35"
              style={subtleBtnStyle}>
              +
            </button>
          </div>
        )}

        {/* Subtle Onboarding / Daily Tip Ribbon */}
        {gameState.status === 'PLAYING' &&
          !isGameMenuOpen &&
          !subModal &&
          !outOfMoves &&
          teachingTipText && (
            <div
              dir={isRtl ? 'rtl' : 'ltr'}
              className="absolute top-2 left-1/2 -translate-x-1/2 pointer-events-none px-3 py-1 rounded-full border backdrop-blur-md text-[11px] sm:text-xs font-medium text-center max-w-[78%] shadow-lg [@media(max-height:450px)]:hidden"
              style={{
                backgroundColor: activeTheme.glassBg,
                borderColor: activeTheme.accent,
                color: activeTheme.text,
              }}>
              {teachingTipText}
            </div>
          )}

        {/* Ephemeral Toast Notification */}
        {toastMsg && (
          <div
            dir={isRtl ? 'rtl' : 'ltr'}
            className="absolute bottom-3 left-1/2 -translate-x-1/2 pointer-events-none z-20 px-3.5 py-1.5 rounded-full border backdrop-blur-md text-xs font-semibold shadow-lg max-w-[92%] text-center"
            style={{
              backgroundColor: 'rgba(15, 23, 42, 0.94)',
              borderColor: activeTheme.accent,
              color: activeTheme.accent,
              overflowWrap: 'break-word',
            }}>
            {toastMsg}
          </div>
        )}
      </div>

      {/* SLIM FROSTED-GLASS ACTION TOOLBAR (HINT, UNDO, Restart) */}
      {gameState.status === 'PLAYING' && (
        <div
          className="shrink-0 w-full flex items-center justify-center gap-2 sm:gap-3 px-2 py-1.5 border-t backdrop-blur-md z-10"
          style={{
            ...frostedGlassStyle,
            paddingBottom: 'max(6px, env(safe-area-inset-bottom, 0px))',
          }}>
          <button
            type="button"
            onClick={handleHint}
            className="min-h-[48px] min-w-[96px] sm:min-w-[124px] px-3 rounded-xl border text-xs sm:text-sm font-bold tracking-wide flex items-center justify-center gap-1.5 transition-transform active:scale-95 shadow-sm whitespace-nowrap"
            style={{
              backgroundColor:
                saveData.hints > 0
                  ? 'rgba(250, 204, 21, 0.16)'
                  : 'rgba(100, 116, 139, 0.16)',
              borderColor:
                saveData.hints > 0
                  ? 'rgba(250, 204, 21, 0.55)'
                  : 'rgba(148, 163, 184, 0.3)',
              color: saveData.hints > 0 ? '#FDE047' : '#94A3B8',
            }}>
            <Sparkles size={16} />
            <span>{t.hintBtn(fmt(saveData.hints))}</span>
          </button>

          <button
            type="button"
            onClick={handleUndo}
            disabled={!hud.canUndo}
            className="min-h-[48px] min-w-[82px] sm:min-w-[104px] px-3 rounded-xl border text-xs sm:text-sm font-bold tracking-wide flex items-center justify-center gap-1.5 transition-transform active:scale-95 disabled:opacity-40 whitespace-nowrap"
            style={subtleBtnStyle}>
            <UndoIcon size={16} />
            <span>{t.undoBtn}</span>
          </button>

          <button
            type="button"
            onClick={handleRestartLevel}
            className="min-h-[48px] min-w-[84px] sm:min-w-[108px] px-3 rounded-xl border text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 transition-transform active:scale-95 whitespace-nowrap"
            style={subtleBtnStyle}>
            <RotateCw size={16} />
            <span>{t.restartBtn}</span>
          </button>
        </div>
      )}

      {/* ================================================================= */}
      {/* HOME / START OVERLAY                                              */}
      {/* ================================================================= */}
      {gameState.status === 'START' && !autoStartPending && assetsReady && (
        <MenuOverlay
          tone="neutral"
          zIndex={40}
          backdropClassName="bg-[#0B0F17]/55 backdrop-blur-[2px]">
          <div
            className="w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto rounded-2xl border backdrop-blur-md p-5 [@media(max-height:450px)]:p-3 flex flex-col items-center gap-3 [@media(max-height:450px)]:gap-1.5 shadow-2xl"
            style={cardSurfaceStyle}>
            {/* Top Bar with 1-tap Bilingual Language Toggle */}
            <div className="w-full flex items-center justify-between gap-2">
              <div
                className="text-[10px] font-bold px-2 py-1 rounded-full border whitespace-nowrap"
                style={{
                  borderColor: 'rgba(250, 204, 21, 0.35)',
                  backgroundColor: 'rgba(250, 204, 21, 0.1)',
                  color: '#FDE047',
                }}>
                {t.hintsLabel}: {fmt(saveData.hints)}
              </div>
              <button
                type="button"
                onClick={toggleLanguage}
                className="min-h-[34px] px-2.5 py-1 rounded-full border text-xs font-bold flex items-center gap-1.5 transition-transform active:scale-95 whitespace-nowrap"
                style={subtleBtnStyle}
                aria-label={t.languageLabel}>
                <GlobeIcon size={14} />
                <span>{lang === 'ar' ? 'عربي / EN' : 'AR / EN'}</span>
              </button>
            </div>

            <div className="relative flex items-center justify-center [@media(max-height:450px)]:hidden">
              <div
                className="absolute inset-0 rounded-full blur-xl opacity-35 pointer-events-none"
                style={{backgroundColor: activeTheme.primary}}
              />
              <img
                src={ASSETS_MANIFEST.brand_emblem}
                alt={t.appTitle}
                className="relative w-20 h-20 sm:w-24 sm:h-24 object-contain"
              />
            </div>

            <div className="flex flex-col items-center text-center gap-1">
              <h1
                className="text-3xl sm:text-4xl [@media(max-height:450px)]:text-2xl font-bold tracking-tight leading-tight"
                style={{fontFamily: DISPLAY_FONT, color: '#F8FAFC'}}>
                {t.appTitle}
              </h1>
              <p
                className="text-[11px] sm:text-xs font-semibold tracking-wide line-clamp-2"
                style={{color: activeTheme.primary}}>
                {t.tagline}
              </p>
            </div>

            <button
              type="button"
              onClick={initGame}
              autoFocus
              data-testid="start-button"
              className="w-full min-h-[48px] px-4 py-2.5 [@media(max-height:450px)]:py-2 rounded-xl font-bold text-base sm:text-lg [@media(max-height:450px)]:text-sm tracking-wide flex items-center justify-center gap-2 transition-transform active:scale-[0.98] shadow-lg"
              style={primaryBtnStyle}>
              <Play size={18} />
              <span>
                {saveData.highestUnlockedLevel > 1 || clearedCount > 0
                  ? t.continueLevel(fmt(resumeTargetLevel))
                  : t.play}
              </span>
            </button>

            {/* Sanitized Progress Strip (0..1000 cleared / 0..3000 stars) */}
            <div className="w-full flex flex-col gap-1.5 [@media(max-height:450px)]:hidden">
              <div
                className="flex flex-wrap items-center justify-between gap-2 text-[11px] px-1"
                style={{color: activeTheme.mutedText}}>
                <span className="flex items-center gap-1 whitespace-nowrap">
                  <img
                    src={ASSETS_MANIFEST.ui_star_gold}
                    alt=""
                    className="w-3.5 h-3.5 object-contain"
                  />
                  {t.starsLabel}: {fmt(totalStars)} / {fmt(TOTAL_LEVELS * 3)}
                </span>
                <span className="whitespace-nowrap">
                  {t.clearedLabel}: {fmt(clearedCount)} / {fmt(TOTAL_LEVELS)}
                </span>
              </div>
              <div
                className="w-full h-1.5 rounded-full overflow-hidden border"
                style={{
                  backgroundColor: activeTheme.troughFill,
                  borderColor: 'rgba(255,255,255,0.06)',
                }}>
                <div
                  className="h-full transition-all duration-300"
                  style={{
                    width: `${campaignClearedPct}%`,
                    backgroundColor: activeTheme.primary,
                  }}
                />
              </div>
            </div>

            <div className="w-full grid grid-cols-2 gap-2 [@media(max-height:450px)]:gap-1.5">
              <button
                type="button"
                onClick={startDailyPuzzle}
                className="min-h-[48px] px-2.5 py-2 rounded-xl border text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 transition-transform active:scale-95"
                style={{
                  ...subtleBtnStyle,
                  borderColor: dailyDone
                    ? activeTheme.accent
                    : activeTheme.tileBorder,
                }}>
                <CalendarIcon size={16} />
                <span className="truncate">
                  {dailyDone ? t.dailyDone : t.dailyPuzzle}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  gameAudio.playCrispClick();
                  navigateToLevelPage(saveData.highestUnlockedLevel);
                  setSubModal('levels');
                }}
                className="min-h-[48px] px-2.5 py-2 rounded-xl border text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 transition-transform active:scale-95"
                style={subtleBtnStyle}>
                <GridIcon size={16} />
                <span className="truncate">{t.levelsBtn(fmt(TOTAL_LEVELS))}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  gameAudio.playCrispClick();
                  setSubModal('achievements');
                }}
                className="min-h-[48px] px-2.5 py-2 rounded-xl border text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 transition-transform active:scale-95"
                style={subtleBtnStyle}>
                <Trophy size={16} />
                <span>{t.badgesBtn}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  gameAudio.playCrispClick();
                  setSubModal('themes');
                }}
                className="min-h-[48px] px-2.5 py-2 rounded-xl border text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 transition-transform active:scale-95"
                style={subtleBtnStyle}>
                <PaletteIcon size={16} />
                <span>{t.themesBtn}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  gameAudio.playCrispClick();
                  setSubModal('settings');
                }}
                className="min-h-[48px] px-2.5 py-2 rounded-xl border text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 transition-transform active:scale-95"
                style={subtleBtnStyle}>
                <Settings size={16} />
                <span>{t.settingsBtn}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  gameAudio.playCrispClick();
                  setSubModal('howtoplay');
                }}
                className="min-h-[48px] px-2.5 py-2 rounded-xl border text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 transition-transform active:scale-95"
                style={subtleBtnStyle}>
                <HelpCircle size={16} />
                <span>{t.rulesBtn}</span>
              </button>
            </div>
          </div>
        </MenuOverlay>
      )}

      {/* ================================================================= */}
      {/* OUT OF MOVES MODAL                                                */}
      {/* ================================================================= */}
      {outOfMoves && gameState.status === 'PLAYING' && (
        <MenuOverlay
          tone="danger"
          zIndex={52}
          backdropClassName="bg-black/75 backdrop-blur-[2px]">
          <div
            className="w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto rounded-2xl border backdrop-blur-md p-5 [@media(max-height:450px)]:p-3 flex flex-col items-center gap-3 [@media(max-height:450px)]:gap-1.5 shadow-2xl"
            style={{
              ...cardSurfaceStyle,
              borderColor: 'rgba(248, 113, 113, 0.45)',
            }}>
            <div
              className="text-[11px] font-bold tracking-[0.18em] uppercase"
              style={{color: '#F87171'}}>
              {hud.isDaily ? t.dailyShort : t.levelShort(fmt(hud.levelId))}
            </div>
            <h2
              className="text-3xl sm:text-4xl [@media(max-height:450px)]:text-2xl font-bold leading-tight text-center"
              style={{fontFamily: DISPLAY_FONT, color: '#FCA5A5'}}>
              {t.outOfMovesTitle}
            </h2>
            <p
              className="text-xs sm:text-sm text-center leading-relaxed [@media(max-height:450px)]:hidden"
              style={{color: activeTheme.mutedText}}>
              {t.outOfMovesDesc}
            </p>

            <button
              type="button"
              autoFocus
              onClick={handleRestartLevel}
              className="w-full min-h-[48px] px-4 py-2.5 rounded-xl font-bold text-base flex items-center justify-center gap-2 transition-transform active:scale-95"
              style={{
                backgroundColor: '#F87171',
                color: '#111318',
              }}>
              <RotateCw size={18} />
              <span>{t.restartLevelBtn}</span>
            </button>

            <div className="w-full grid grid-cols-2 gap-2">
              {hud.canUndo && (
                <button
                  type="button"
                  onClick={handleUndo}
                  className="min-h-[48px] px-3 py-2 rounded-xl border text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 active:scale-95"
                  style={subtleBtnStyle}>
                  <UndoIcon size={16} />
                  <span>{t.undoBtn}</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleQuitToMenu}
                className={`${
                  hud.canUndo ? '' : 'col-span-2'
                } min-h-[48px] px-3 py-2 rounded-xl border text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 active:scale-95`}
                style={subtleBtnStyle}>
                <Home size={16} />
                <span>{t.homeBtn}</span>
              </button>
            </div>
          </div>
        </MenuOverlay>
      )}

      {/* ================================================================= */}
      {/* GAME MENU OVERLAY                                                 */}
      {/* ================================================================= */}
      {isGameMenuOpen && gameState.status === 'PLAYING' && (
        <MenuOverlay
          tone="neutral"
          zIndex={50}
          backdropClassName="bg-black/70 backdrop-blur-[2px]">
          <div
            className="w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto rounded-2xl border backdrop-blur-md p-5 [@media(max-height:450px)]:p-3 flex flex-col items-center gap-3 [@media(max-height:450px)]:gap-1.5 shadow-2xl"
            style={cardSurfaceStyle}>
            <h2
              className="text-3xl sm:text-4xl [@media(max-height:450px)]:text-2xl font-bold leading-tight"
              style={{fontFamily: DISPLAY_FONT}}>
              {t.gameMenuTitle}
            </h2>

            <button
              type="button"
              autoFocus
              onClick={() => {
                gameAudio.playCrispClick();
                setIsGameMenuOpen(false);
              }}
              className="w-full min-h-[48px] px-4 py-2.5 [@media(max-height:450px)]:py-2 rounded-xl font-bold text-base sm:text-lg [@media(max-height:450px)]:text-sm flex items-center justify-center gap-2 transition-transform active:scale-[0.98]"
              style={primaryBtnStyle}>
              <Play size={18} />
              <span>{t.resumeBtn}</span>
            </button>

            <div className="w-full grid grid-cols-2 gap-2 [@media(max-height:450px)]:gap-1.5">
              <button
                type="button"
                onClick={handleRestartLevel}
                className="min-h-[48px] px-2.5 py-2 rounded-xl border text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 active:scale-95"
                style={subtleBtnStyle}>
                <RotateCw size={15} />
                <span>{t.tryLevelAgain}</span>
              </button>

              <button
                type="button"
                onClick={handleQuitToMenu}
                className="min-h-[48px] px-2.5 py-2 rounded-xl border text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 active:scale-95"
                style={subtleBtnStyle}>
                <Home size={15} />
                <span>{t.quitToMenu}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const nextMuted = gameAudio.toggleMute();
                  commitSave((prev) => ({
                    ...prev,
                    settings: {...prev.settings, sfxEnabled: !nextMuted},
                  }));
                }}
                className="min-h-[48px] px-2.5 py-2 rounded-xl border text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 active:scale-95"
                style={subtleBtnStyle}>
                {sfxMuted ? <VolumeX size={15} /> : <Volume2 size={15} />}
                <span>{t.sfxLabel(!sfxMuted)}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const nextMusicEnabled = musicMuted;
                  commitSave((prev) => ({
                    ...prev,
                    settings: {...prev.settings, musicEnabled: nextMusicEnabled},
                  }));
                }}
                className="min-h-[48px] px-2.5 py-2 rounded-xl border text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 active:scale-95"
                style={subtleBtnStyle}>
                {musicMuted ? <VolumeX size={15} /> : <Sparkles size={15} />}
                <span>{t.musicLabel(!musicMuted)}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  gameAudio.playCrispClick();
                  setAssistOn((prev) => !prev);
                }}
                className="min-h-[48px] px-2.5 py-2 rounded-xl border text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 active:scale-95"
                style={{
                  ...subtleBtnStyle,
                  borderColor: assistOn
                    ? activeTheme.accent
                    : activeTheme.tileBorder,
                }}>
                <Zap size={15} />
                <span>{t.assistLabel(assistOn)}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  gameAudio.playCrispClick();
                  setSubModal('howtoplay');
                }}
                className="min-h-[48px] px-2.5 py-2 rounded-xl border text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 active:scale-95"
                style={subtleBtnStyle}>
                <HelpCircle size={15} />
                <span>{t.howToPlay}</span>
              </button>
            </div>
          </div>
        </MenuOverlay>
      )}

      {/* ================================================================= */}
      {/* LEVEL COMPLETE MODAL                                              */}
      {/* ================================================================= */}
      {gameState.status === 'LEVEL_COMPLETE' && (
        <MenuOverlay
          tone="neutral"
          zIndex={55}
          backdropClassName="bg-black/70 backdrop-blur-[2px]">
          <div
            className="w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto rounded-2xl border backdrop-blur-md p-5 [@media(max-height:450px)]:p-3 flex flex-col items-center gap-3 [@media(max-height:450px)]:gap-1.5 shadow-2xl"
            style={cardSurfaceStyle}>
            <div
              className="text-[11px] font-bold tracking-[0.16em] uppercase"
              style={{color: activeTheme.accent}}>
              {hud.isDaily
                ? t.dailyChallengeComplete
                : t.levelClearedHeader(fmt(hud.levelId))}
            </div>
            <h2
              className="text-3xl sm:text-4xl [@media(max-height:450px)]:text-2xl font-bold leading-tight text-center"
              style={{fontFamily: DISPLAY_FONT}}>
              {hud.earnedStars === 3
                ? t.flawlessTitle
                : hud.earnedStars === 2
                  ? t.wellReasonedTitle
                  : t.mazeClearedTitle}
            </h2>

            <div className="flex items-center justify-center gap-3 my-1">
              {[1, 2, 3].map((idx) => (
                <img
                  key={idx}
                  src={ASSETS_MANIFEST.ui_star_gold}
                  alt=""
                  className="w-11 h-11 sm:w-12 sm:h-12 object-contain transition-transform"
                  style={{
                    opacity: idx <= hud.earnedStars ? 1 : 0.2,
                    filter: idx <= hud.earnedStars ? 'none' : 'grayscale(1)',
                    transform:
                      idx <= hud.earnedStars ? 'scale(1.04)' : 'scale(0.9)',
                  }}
                />
              ))}
            </div>

            {hud.isNewBestTime && !hud.isDaily && (
              <div
                className="px-3 py-0.5 rounded-full border text-[11px] font-bold tracking-wide"
                style={{
                  backgroundColor: 'rgba(250, 204, 21, 0.16)',
                  borderColor: 'rgba(250, 204, 21, 0.55)',
                  color: '#FDE047',
                }}>
                {t.newBestBadge}
              </div>
            )}

            <div
              className={`w-full grid ${
                !hud.isDaily && hud.bestTimeSec !== null
                  ? 'grid-cols-4'
                  : 'grid-cols-3'
              } gap-1.5 text-center rounded-xl border p-2.5 [@media(max-height:450px)]:hidden`}
              style={{
                backgroundColor: activeTheme.tileFill,
                borderColor: activeTheme.tileBorder,
              }}>
              <div>
                <div
                  className="text-[10px] tracking-wider"
                  style={{color: activeTheme.mutedText}}>
                  {t.timeStat}
                </div>
                <div dir="ltr" className="text-sm sm:text-base font-bold">
                  {timerStr}
                </div>
              </div>
              {!hud.isDaily && hud.bestTimeSec !== null && (
                <div>
                  <div
                    className="text-[10px] tracking-wider"
                    style={{color: '#FDE047'}}>
                    {t.bestTimeStat}
                  </div>
                  <div
                    dir="ltr"
                    className="text-sm sm:text-base font-bold"
                    style={{color: '#FDE047'}}>
                    {formatTimerLocale(hud.bestTimeSec, lang)}
                  </div>
                </div>
              )}
              <div>
                <div
                  className="text-[10px] tracking-wider"
                  style={{color: activeTheme.mutedText}}>
                  {t.movesLeftStat}
                </div>
                <div className="text-sm sm:text-base font-bold">
                  {fmt(hud.movesLeft)}
                </div>
              </div>
              <div>
                <div
                  className="text-[10px] tracking-wider"
                  style={{color: activeTheme.mutedText}}>
                  {t.mistakesStat}
                </div>
                <div
                  className="text-sm sm:text-base font-bold"
                  style={{
                    color:
                      hud.mistakes > 0 ? activeTheme.error : activeTheme.text,
                  }}>
                  {fmt(hud.mistakes)}
                </div>
              </div>
            </div>

            <div className="w-full grid grid-cols-1 [@media(max-height:450px)]:grid-cols-2 gap-2">
              <button
                type="button"
                autoFocus
                data-testid="start-button"
                onClick={handleNextLevel}
                className="w-full min-h-[48px] px-4 py-2.5 rounded-xl font-bold text-base flex items-center justify-center gap-2 transition-transform active:scale-95"
                style={primaryBtnStyle}>
                <Play size={18} />
                <span>{hud.isDaily ? t.doneBtn : t.nextLevelBtn}</span>
              </button>

              <div className="w-full grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleRestartLevel}
                  className="min-h-[48px] px-3 py-2 rounded-xl border text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 active:scale-95"
                  style={subtleBtnStyle}>
                  <RotateCw size={15} />
                  <span>{t.replayBtn}</span>
                </button>
                <button
                  type="button"
                  onClick={handleQuitToMenu}
                  className="min-h-[48px] px-3 py-2 rounded-xl border text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 active:scale-95"
                  style={subtleBtnStyle}>
                  <Home size={15} />
                  <span>{t.homeBtn}</span>
                </button>
              </div>
            </div>
          </div>
        </MenuOverlay>
      )}

      {/* ================================================================= */}
      {/* CAMPAIGN VICTORY MODAL                                            */}
      {/* ================================================================= */}
      {gameState.status === 'VICTORY' && (
        <MenuOverlay
          tone="neutral"
          zIndex={55}
          backdropClassName="bg-black/75 backdrop-blur-[2px]">
          <div
            className="w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto rounded-2xl border backdrop-blur-md p-5 [@media(max-height:450px)]:p-3 flex flex-col items-center gap-3 [@media(max-height:450px)]:gap-1.5 shadow-2xl"
            style={cardSurfaceStyle}>
            <img
              src={ASSETS_MANIFEST.achievement_seal}
              alt=""
              className="w-16 h-16 object-contain [@media(max-height:450px)]:hidden"
            />
            <div
              className="text-[11px] font-bold tracking-[0.16em] uppercase"
              style={{color: activeTheme.accent}}>
              {t.allMazesCleared(fmt(TOTAL_LEVELS))}
            </div>
            <h2
              className="text-3xl sm:text-4xl [@media(max-height:450px)]:text-2xl font-bold leading-tight text-center"
              style={{fontFamily: DISPLAY_FONT}}>
              {t.grandmasterTitle(fmt(TOTAL_LEVELS))}
            </h2>
            <p
              className="text-sm font-medium text-center"
              style={{color: activeTheme.mutedText}}>
              {t.victorySummary(
                fmt(gameState.score),
                fmt(totalStars),
                fmt(TOTAL_LEVELS * 3),
              )}
            </p>
            <div className="w-full grid grid-cols-1 [@media(max-height:450px)]:grid-cols-2 gap-2">
              <button
                type="button"
                autoFocus
                data-testid="start-button"
                onClick={resetGame}
                className="w-full min-h-[48px] px-4 py-2.5 rounded-xl font-bold text-base flex items-center justify-center gap-2 active:scale-95"
                style={primaryBtnStyle}>
                <RotateCw size={18} />
                <span>{t.playAgainBtn}</span>
              </button>
              <button
                type="button"
                onClick={handleQuitToMenu}
                className="w-full min-h-[48px] px-4 py-2.5 rounded-xl border text-sm font-semibold flex items-center justify-center gap-2 active:scale-95"
                style={subtleBtnStyle}>
                <Home size={16} />
                <span>{t.homeBtn}</span>
              </button>
            </div>
          </div>
        </MenuOverlay>
      )}

      {/* ================================================================= */}
      {/* SUB-MODAL: 1,000-LEVEL PAGINATED SELECT + JUMP TO LEVEL           */}
      {/* ================================================================= */}
      {subModal === 'levels' && (
        <MenuOverlay
          tone="neutral"
          zIndex={60}
          backdropClassName="bg-black/80 backdrop-blur-[2px]">
          <div
            className="w-full max-w-lg max-h-[calc(100dvh-20px)] overflow-y-auto touch-auto rounded-2xl border backdrop-blur-md p-4 sm:p-5 flex flex-col gap-2.5 shadow-2xl"
            style={cardSurfaceStyle}>
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h2
                  className="text-2xl font-bold leading-tight"
                  style={{fontFamily: DISPLAY_FONT}}>
                  {t.selectMazeTitle}
                </h2>
                <div
                  className="text-[11px]"
                  style={{color: activeTheme.mutedText}}>
                  {t.clearedAndStars(
                    fmt(clearedCount),
                    fmt(TOTAL_LEVELS),
                    fmt(totalStars),
                    fmt(TOTAL_LEVELS * 3),
                  )}
                </div>
              </div>
              <button
                type="button"
                autoFocus
                onClick={() => setSubModal(null)}
                className="shrink-0 min-w-[48px] min-h-[48px] rounded-xl border flex items-center justify-center text-xs font-semibold"
                style={subtleBtnStyle}>
                <X size={18} />
              </button>
            </div>

            {/* Jump to Level Input + Jump to Current */}
            <form
              onSubmit={handleJumpSubmit}
              className="flex flex-wrap items-center gap-1.5">
              <input
                type="number"
                min={1}
                max={TOTAL_LEVELS}
                inputMode="numeric"
                value={jumpInput}
                onChange={(e) => setJumpInput(e.target.value)}
                placeholder={t.jumpPlaceholder}
                className="flex-1 min-w-[110px] min-h-[40px] px-3 rounded-lg border text-xs font-semibold bg-transparent outline-none focus:ring-1"
                style={{
                  borderColor: activeTheme.tileBorder,
                  backgroundColor: activeTheme.troughFill,
                  color: activeTheme.text,
                }}
              />
              <button
                type="submit"
                className="min-h-[40px] px-3 rounded-lg text-xs font-bold whitespace-nowrap active:scale-95"
                style={primaryBtnStyle}>
                {t.goBtn}
              </button>
              <button
                type="button"
                onClick={() => {
                  gameAudio.playCrispClick();
                  navigateToLevelPage(saveData.highestUnlockedLevel);
                }}
                className="min-h-[40px] px-2.5 rounded-lg border text-xs font-semibold whitespace-nowrap active:scale-95"
                style={subtleBtnStyle}>
                {t.jumpToCurrent(fmt(saveData.highestUnlockedLevel))}
              </button>
            </form>

            {/* 10 Chapter Tabs (1–100 .. 901–1000) in clean 5x2 grid */}
            <div className="grid grid-cols-5 gap-1">
              {Array.from({length: CHAPTER_COUNT}, (_, ci) => {
                const start = ci * CHAPTER_SIZE + 1;
                const end = (ci + 1) * CHAPTER_SIZE;
                const active = ci === chapterIdx;
                return (
                  <button
                    key={ci}
                    type="button"
                    onClick={() => {
                      gameAudio.playCrispClick();
                      setChapterIdx(ci);
                      setSubPageIdx(0);
                    }}
                    className="min-h-[34px] rounded-lg border text-[10px] font-bold transition-transform active:scale-95 whitespace-nowrap px-0.5"
                    style={{
                      backgroundColor: active
                        ? activeTheme.buttonBg
                        : activeTheme.tileFill,
                      color: active
                        ? activeTheme.buttonText
                        : activeTheme.mutedText,
                      borderColor: active
                        ? activeTheme.buttonBg
                        : activeTheme.tileBorder,
                    }}>
                    {fmt(start)}–{fmt(end)}
                  </button>
                );
              })}
            </div>

            {/* 4 Sub-Page Pills (25 levels per page) */}
            <div className="grid grid-cols-4 gap-1">
              {[0, 1, 2, 3].map((pi) => {
                const s = chapterStart + pi * SUBPAGE_SIZE;
                const e = Math.min(TOTAL_LEVELS, s + SUBPAGE_SIZE - 1);
                const active = pi === subPageIdx;
                return (
                  <button
                    key={pi}
                    type="button"
                    onClick={() => {
                      gameAudio.playCrispClick();
                      setSubPageIdx(pi);
                    }}
                    className="min-h-[32px] rounded-md border text-[10px] font-bold whitespace-nowrap active:scale-95"
                    style={{
                      backgroundColor: active
                        ? 'rgba(56, 189, 248, 0.2)'
                        : activeTheme.troughFill,
                      borderColor: active
                        ? activeTheme.primary
                        : activeTheme.tileBorder,
                      color: active ? '#7DD3FC' : activeTheme.mutedText,
                    }}>
                    {fmt(s)}–{fmt(e)}
                  </button>
                );
              })}
            </div>

            {/* Band Header + Active 25-Level Grid */}
            <div className="flex items-center justify-between gap-2 text-[11px] font-bold">
              <span style={{color: activeTheme.accent}}>
                {t.bandNames[pageBand]} ({fmt(pageStart)}–{fmt(pageEnd)})
              </span>
              <span
                dir="ltr"
                style={{color: activeTheme.mutedText, fontFamily: MONO_FONT}}>
                {pageGridSample.cols}×{pageGridSample.rows}+
              </span>
            </div>

            <div className="grid grid-cols-5 gap-1.5">
              {Array.from(
                {length: pageEnd - pageStart + 1},
                (_, i) => pageStart + i,
              ).map((id) => {
                const unlocked = id <= saveData.highestUnlockedLevel;
                const stars = saveData.levelStars[id] ?? 0;
                const bestSec = saveData.bestTimes[id];
                const isCurrent = id === saveData.highestUnlockedLevel;
                const bestLabel =
                  bestSec && bestSec > 0 ? formatTimerLocale(bestSec, lang) : '';
                return (
                  <button
                    key={id}
                    type="button"
                    disabled={!unlocked}
                    title={
                      bestLabel
                        ? t.levelTileBestTooltip(fmt(id), bestLabel)
                        : undefined
                    }
                    onClick={() => {
                      gameAudio.playCrispClick();
                      startRun(id, 0);
                    }}
                    className="min-h-[50px] py-1 rounded-lg border flex flex-col items-center justify-center gap-0.5 transition-transform active:scale-95 disabled:opacity-40"
                    style={{
                      backgroundColor: unlocked
                        ? activeTheme.tileFill
                        : activeTheme.troughFill,
                      borderColor: isCurrent
                        ? activeTheme.primary
                        : stars === 3
                          ? activeTheme.accent
                          : activeTheme.tileBorder,
                      borderWidth: isCurrent ? 2 : 1,
                    }}>
                    <span className="text-xs font-bold leading-none">
                      {unlocked ? fmt(id) : <LockIcon size={12} />}
                    </span>
                    {unlocked && (
                      <div className="flex items-center gap-0.5">
                        {[1, 2, 3].map((s) => (
                          <img
                            key={s}
                            src={ASSETS_MANIFEST.ui_star_gold}
                            alt=""
                            className="w-2.5 h-2.5 object-contain"
                            style={{
                              opacity: s <= stars ? 1 : 0.16,
                              filter: s <= stars ? 'none' : 'grayscale(1)',
                            }}
                          />
                        ))}
                      </div>
                    )}
                    {unlocked && bestLabel && (
                      <span
                        dir="ltr"
                        className="text-[9px] leading-none font-semibold"
                        style={{color: activeTheme.mutedText}}>
                        {bestLabel}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setSubModal(null)}
              className="w-full min-h-[48px] rounded-xl text-sm font-bold flex items-center justify-center gap-1.5 mt-1"
              style={primaryBtnStyle}>
              <BackChevron size={16} />
              <span>{t.backBtn}</span>
            </button>
          </div>
        </MenuOverlay>
      )}

      {/* ================================================================= */}
      {/* SUB-MODAL: ACHIEVEMENTS                                           */}
      {/* ================================================================= */}
      {subModal === 'achievements' && (
        <MenuOverlay
          tone="neutral"
          zIndex={60}
          backdropClassName="bg-black/80 backdrop-blur-[2px]">
          <div
            className="w-full max-w-md max-h-[calc(100dvh-20px)] overflow-y-auto touch-auto rounded-2xl border backdrop-blur-md p-4 sm:p-5 flex flex-col gap-3 shadow-2xl"
            style={cardSurfaceStyle}>
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2
                  className="text-2xl font-bold leading-tight"
                  style={{fontFamily: DISPLAY_FONT}}>
                  {t.achievementsTitle}
                </h2>
                <div
                  className="text-[11px]"
                  style={{color: activeTheme.mutedText}}>
                  {t.unlockedCount(
                    fmt(saveData.achievements.length),
                    fmt(ACHIEVEMENTS.length),
                    fmt(saveData.dailyStreak),
                  )}
                </div>
              </div>
              <button
                type="button"
                autoFocus
                onClick={() => setSubModal(null)}
                className="shrink-0 min-w-[48px] min-h-[48px] rounded-xl border flex items-center justify-center"
                style={subtleBtnStyle}>
                <X size={18} />
              </button>
            </div>

            <div className="flex flex-col gap-2">
              {ACHIEVEMENTS.map((ach) => {
                const earned = saveData.achievements.includes(ach.id);
                const loc = t.achText[ach.id] ?? {
                  title: ach.title,
                  description: ach.description,
                };
                return (
                  <div
                    key={ach.id}
                    className="rounded-xl border p-2.5 flex items-center gap-3"
                    style={{
                      backgroundColor: activeTheme.tileFill,
                      borderColor: earned
                        ? activeTheme.accent
                        : activeTheme.tileBorder,
                      opacity: earned ? 1 : 0.62,
                    }}>
                    <img
                      src={ASSETS_MANIFEST.achievement_seal}
                      alt=""
                      className="w-10 h-10 object-contain shrink-0 rounded-full"
                      style={{
                        filter: earned ? 'none' : 'grayscale(1) opacity(0.55)',
                      }}
                    />
                    <div className="min-w-0 flex-1 text-start">
                      <div className="text-xs sm:text-sm font-bold leading-tight">
                        {loc.title}
                      </div>
                      <div
                        className="text-[11px] leading-snug"
                        style={{color: activeTheme.mutedText}}>
                        {loc.description}
                      </div>
                    </div>
                    {earned && (
                      <span
                        className="shrink-0 w-6 h-6 rounded-full flex items-center justify-center"
                        style={{
                          backgroundColor: activeTheme.accent,
                          color: '#0B1120',
                        }}>
                        <CheckIcon size={13} />
                      </span>
                    )}
                  </div>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setSubModal(null)}
              className="w-full min-h-[48px] rounded-xl text-sm font-bold flex items-center justify-center gap-1.5"
              style={primaryBtnStyle}>
              <BackChevron size={16} />
              <span>{t.closeBtn}</span>
            </button>
          </div>
        </MenuOverlay>
      )}

      {/* ================================================================= */}
      {/* SUB-MODAL: STAR-UNLOCKED DARK NEON THEMES                         */}
      {/* ================================================================= */}
      {subModal === 'themes' && (
        <MenuOverlay
          tone="neutral"
          zIndex={60}
          backdropClassName="bg-black/80 backdrop-blur-[2px]">
          <div
            className="w-full max-w-md max-h-[calc(100dvh-20px)] overflow-y-auto touch-auto rounded-2xl border backdrop-blur-md p-4 sm:p-5 flex flex-col gap-3 shadow-2xl"
            style={cardSurfaceStyle}>
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2
                  className="text-2xl font-bold leading-tight"
                  style={{fontFamily: DISPLAY_FONT}}>
                  {t.themesTitle}
                </h2>
                <div
                  className="text-[11px]"
                  style={{color: activeTheme.mutedText}}>
                  {t.themesSubtitle(fmt(totalStars), fmt(TOTAL_LEVELS * 3))}
                </div>
              </div>
              <button
                type="button"
                autoFocus
                onClick={() => setSubModal(null)}
                className="shrink-0 min-w-[48px] min-h-[48px] rounded-xl border flex items-center justify-center"
                style={subtleBtnStyle}>
                <X size={18} />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-2">
              {BOARD_THEMES.map((th) => {
                const unlocked = totalStars >= th.unlockStars;
                const selected = saveData.settings.activeThemeId === th.id;
                return (
                  <button
                    key={th.id}
                    type="button"
                    disabled={!unlocked}
                    onClick={() => {
                      gameAudio.playConfirmSelect();
                      commitSave((prev) => ({
                        ...prev,
                        settings: {...prev.settings, activeThemeId: th.id},
                      }));
                    }}
                    className="w-full min-h-[56px] rounded-xl border p-3 flex items-center justify-between gap-3 text-start transition-transform active:scale-[0.98] disabled:opacity-55"
                    style={{
                      backgroundColor: th.boardPlateFill,
                      borderColor: selected ? th.primary : th.boardFrameBorder,
                      color: th.text,
                      borderWidth: selected ? 2 : 1,
                    }}>
                    <div className="flex items-center gap-3">
                      <div className="flex items-center gap-1" dir="ltr">
                        {th.arrowPalette.slice(0, 4).map((hex) => (
                          <span
                            key={hex}
                            className="w-4 h-4 rounded-full border border-black/40"
                            style={{backgroundColor: hex}}
                          />
                        ))}
                      </div>
                      <div>
                        <div className="text-sm font-bold leading-tight">
                          {t.themeNames[th.id]}
                        </div>
                        <div className="text-[11px] opacity-75">
                          {unlocked
                            ? selected
                              ? t.activeLabel
                              : t.tapToApply
                            : t.requiresStars(fmt(th.unlockStars))}
                        </div>
                      </div>
                    </div>
                    {!unlocked ? (
                      <LockIcon size={16} />
                    ) : selected ? (
                      <CheckIcon size={16} />
                    ) : null}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setSubModal(null)}
              className="w-full min-h-[48px] rounded-xl text-sm font-bold flex items-center justify-center gap-1.5"
              style={primaryBtnStyle}>
              <BackChevron size={16} />
              <span>{t.closeBtn}</span>
            </button>
          </div>
        </MenuOverlay>
      )}

      {/* ================================================================= */}
      {/* SUB-MODAL: SETTINGS (with Language Segmented Control)             */}
      {/* ================================================================= */}
      {subModal === 'settings' && (
        <MenuOverlay
          tone="neutral"
          zIndex={60}
          backdropClassName="bg-black/80 backdrop-blur-[2px]">
          <div
            className="w-full max-w-md max-h-[calc(100dvh-20px)] overflow-y-auto touch-auto rounded-2xl border backdrop-blur-md p-4 sm:p-5 flex flex-col gap-3 shadow-2xl"
            style={cardSurfaceStyle}>
            <div className="flex items-center justify-between gap-2">
              <h2
                className="text-2xl font-bold leading-tight"
                style={{fontFamily: DISPLAY_FONT}}>
                {t.settingsTitle}
              </h2>
              <button
                type="button"
                autoFocus
                onClick={() => setSubModal(null)}
                className="shrink-0 min-w-[48px] min-h-[48px] rounded-xl border flex items-center justify-center"
                style={subtleBtnStyle}>
                <X size={18} />
              </button>
            </div>

            {/* Bilingual Language Segmented Control */}
            <div
              className="rounded-xl border p-2.5 flex flex-col gap-2"
              style={{
                backgroundColor: activeTheme.troughFill,
                borderColor: activeTheme.tileBorder,
              }}>
              <div
                className="text-xs font-bold flex items-center gap-1.5"
                style={{color: activeTheme.mutedText}}>
                <GlobeIcon size={14} />
                <span>{t.languageLabel}</span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => setLanguage('ar')}
                  className="min-h-[44px] rounded-lg border text-xs sm:text-sm font-bold transition-transform active:scale-95"
                  style={{
                    backgroundColor:
                      lang === 'ar'
                        ? activeTheme.buttonBg
                        : activeTheme.tileFill,
                    color:
                      lang === 'ar'
                        ? activeTheme.buttonText
                        : activeTheme.text,
                    borderColor:
                      lang === 'ar'
                        ? activeTheme.buttonBg
                        : activeTheme.tileBorder,
                  }}>
                  {t.arabicOption}
                </button>
                <button
                  type="button"
                  onClick={() => setLanguage('en')}
                  className="min-h-[44px] rounded-lg border text-xs sm:text-sm font-bold transition-transform active:scale-95"
                  style={{
                    backgroundColor:
                      lang === 'en'
                        ? activeTheme.buttonBg
                        : activeTheme.tileFill,
                    color:
                      lang === 'en'
                        ? activeTheme.buttonText
                        : activeTheme.text,
                    borderColor:
                      lang === 'en'
                        ? activeTheme.buttonBg
                        : activeTheme.tileBorder,
                  }}>
                  {t.englishOption}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  const nextMuted = gameAudio.toggleMute();
                  commitSave((prev) => ({
                    ...prev,
                    settings: {...prev.settings, sfxEnabled: !nextMuted},
                  }));
                }}
                className="min-h-[48px] px-2.5 rounded-xl border text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5"
                style={subtleBtnStyle}>
                {sfxMuted ? <VolumeX size={16} /> : <Volume2 size={16} />}
                <span>{t.sfxLabel(!sfxMuted)}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const nextMusicEnabled = musicMuted;
                  commitSave((prev) => ({
                    ...prev,
                    settings: {...prev.settings, musicEnabled: nextMusicEnabled},
                  }));
                }}
                className="min-h-[48px] px-2.5 rounded-xl border text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5"
                style={subtleBtnStyle}>
                {musicMuted ? <VolumeX size={16} /> : <Sparkles size={16} />}
                <span>{t.musicLabel(!musicMuted)}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  gameAudio.playCrispClick();
                  commitSave((prev) => ({
                    ...prev,
                    settings: {
                      ...prev.settings,
                      clueClarity: !prev.settings.clueClarity,
                    },
                  }));
                }}
                className="min-h-[48px] px-2.5 rounded-xl border text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5"
                style={{
                  ...subtleBtnStyle,
                  borderColor: saveData.settings.clueClarity
                    ? activeTheme.accent
                    : activeTheme.tileBorder,
                }}>
                <Info size={16} />
                <span>{t.glowLabel(saveData.settings.clueClarity)}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  gameAudio.playCrispClick();
                  commitSave((prev) => ({
                    ...prev,
                    settings: {
                      ...prev.settings,
                      reducedMotion: !prev.settings.reducedMotion,
                    },
                  }));
                }}
                className="min-h-[48px] px-2.5 rounded-xl border text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5"
                style={subtleBtnStyle}>
                <span>{t.motionLabel(saveData.settings.reducedMotion)}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  gameAudio.playCrispClick();
                  commitSave((prev) => ({
                    ...prev,
                    settings: {
                      ...prev.settings,
                      highContrast: !prev.settings.highContrast,
                    },
                  }));
                }}
                className="col-span-2 min-h-[44px] px-2.5 rounded-xl border text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5"
                style={{
                  ...subtleBtnStyle,
                  borderColor: saveData.settings.highContrast
                    ? activeTheme.accent
                    : activeTheme.tileBorder,
                }}>
                <span>{t.highContrastLabel(saveData.settings.highContrast)}</span>
              </button>
            </div>

            {/* Save Persistence Health Status */}
            <div
              className="rounded-xl border px-3 py-2 text-[11px] flex items-center justify-between gap-2"
              style={{
                backgroundColor: activeTheme.tileFill,
                borderColor: storageOk
                  ? 'rgba(52, 211, 153, 0.32)'
                  : 'rgba(248, 113, 113, 0.45)',
                color: activeTheme.mutedText,
              }}>
              <span>{t.saveStatusLabel}</span>
              <span
                style={{
                  color: storageOk ? '#34D399' : '#FCA5A5',
                  fontWeight: 700,
                }}>
                {storageOk ? t.saveStatusOk : t.saveStatusFallback}
              </span>
            </div>

            {verifyReport && (
              <div
                className="rounded-xl border px-3 py-2 text-[11px] flex items-center justify-between gap-2"
                style={{
                  backgroundColor: activeTheme.tileFill,
                  borderColor: activeTheme.tileBorder,
                  color: activeTheme.mutedText,
                }}>
                <span>{t.solverGuarantee}</span>
                <span style={{color: activeTheme.accent, fontWeight: 700}}>
                  {t.solverVerified(
                    fmt(verifyReport.passed),
                    fmt(verifyReport.total),
                  )}
                </span>
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                gameAudio.playCrispClick();
                setShowResetConfirm(true);
              }}
              className="w-full min-h-[48px] rounded-xl border text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 transition-transform active:scale-95"
              style={{
                backgroundColor: 'rgba(239, 68, 68, 0.14)',
                borderColor: 'rgba(248, 113, 113, 0.45)',
                color: '#FCA5A5',
              }}>
              <RotateCw size={15} />
              <span>{t.resetProgressBtn}</span>
            </button>

            <button
              type="button"
              onClick={() => setSubModal(null)}
              className="w-full min-h-[48px] rounded-xl text-sm font-bold flex items-center justify-center gap-1.5"
              style={primaryBtnStyle}>
              <BackChevron size={16} />
              <span>{t.closeBtn}</span>
            </button>
          </div>
        </MenuOverlay>
      )}

      {/* ================================================================= */}
      {/* SUB-MODAL: EXPLICIT RESET PROGRESS CONFIRMATION DIALOG            */}
      {/* ================================================================= */}
      {showResetConfirm && (
        <MenuOverlay
          tone="danger"
          zIndex={70}
          backdropClassName="bg-black/85 backdrop-blur-[3px]">
          <div
            className="w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto rounded-2xl border backdrop-blur-md p-5 [@media(max-height:450px)]:p-3 flex flex-col items-center gap-3 [@media(max-height:450px)]:gap-2 shadow-2xl"
            style={{
              ...cardSurfaceStyle,
              borderColor: 'rgba(248, 113, 113, 0.55)',
            }}>
            <h2
              className="text-2xl sm:text-3xl [@media(max-height:450px)]:text-xl font-bold leading-tight text-center"
              style={{fontFamily: DISPLAY_FONT, color: '#FCA5A5'}}>
              {t.resetConfirmTitle}
            </h2>
            <p
              className="text-xs sm:text-sm text-center leading-relaxed"
              style={{color: activeTheme.mutedText}}>
              {t.resetConfirmBody}
            </p>
            <div className="w-full grid grid-cols-2 gap-2">
              <button
                type="button"
                autoFocus
                onClick={() => {
                  gameAudio.playCrispClick();
                  setShowResetConfirm(false);
                }}
                className="min-h-[48px] px-3 rounded-xl border text-xs sm:text-sm font-semibold flex items-center justify-center active:scale-95"
                style={subtleBtnStyle}>
                {t.resetConfirmCancel}
              </button>
              <button
                type="button"
                onClick={() => {
                  void handleConfirmResetProgress();
                }}
                className="min-h-[48px] px-3 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center active:scale-95"
                style={{
                  backgroundColor: '#F87171',
                  color: '#111318',
                }}>
                {t.resetConfirmYes}
              </button>
            </div>
          </div>
        </MenuOverlay>
      )}

      {/* ================================================================= */}
      {/* SUB-MODAL: HOW TO PLAY                                            */}
      {/* ================================================================= */}
      {subModal === 'howtoplay' && (
        <MenuOverlay
          tone="neutral"
          zIndex={65}
          backdropClassName="bg-black/82 backdrop-blur-[2px]">
          <div
            className="w-full max-w-md max-h-[calc(100dvh-20px)] overflow-y-auto touch-auto rounded-2xl border backdrop-blur-md p-4 sm:p-5 flex flex-col gap-3 shadow-2xl"
            style={cardSurfaceStyle}>
            <div className="flex items-center justify-between gap-2">
              <h2
                className="text-2xl font-bold leading-tight"
                style={{fontFamily: DISPLAY_FONT}}>
                {t.howToPlay}
              </h2>
              <button
                type="button"
                autoFocus
                onClick={() => setSubModal(null)}
                className="shrink-0 min-w-[48px] min-h-[48px] rounded-xl border flex items-center justify-center"
                style={subtleBtnStyle}>
                <X size={18} />
              </button>
            </div>

            <div className="flex flex-col gap-2 text-xs sm:text-sm leading-relaxed text-start">
              <div
                className="rounded-xl border p-3"
                style={{
                  backgroundColor: activeTheme.tileFill,
                  borderColor: activeTheme.tileBorder,
                }}>
                <div className="font-bold mb-0.5" style={{color: '#38BDF8'}}>
                  {t.rule1Title}
                </div>
                <p style={{color: activeTheme.mutedText}}>{t.rule1Body}</p>
              </div>

              <div
                className="rounded-xl border p-3"
                style={{
                  backgroundColor: activeTheme.tileFill,
                  borderColor: activeTheme.tileBorder,
                }}>
                <div className="font-bold mb-0.5" style={{color: '#34D399'}}>
                  {t.rule2Title}
                </div>
                <p style={{color: activeTheme.mutedText}}>{t.rule2Body}</p>
              </div>

              <div
                className="rounded-xl border p-3"
                style={{
                  backgroundColor: activeTheme.tileFill,
                  borderColor: activeTheme.tileBorder,
                }}>
                <div className="font-bold mb-0.5" style={{color: '#FACC15'}}>
                  {t.rule3Title}
                </div>
                <p style={{color: activeTheme.mutedText}}>{t.rule3Body}</p>
              </div>

              <div
                className="rounded-xl border p-3 text-xs"
                style={{
                  backgroundColor: activeTheme.troughFill,
                  borderColor: activeTheme.boardFrameBorder,
                  color: activeTheme.mutedText,
                }}>
                <strong>{t.controlsHintTitle}</strong> {t.controlsHintBody}
              </div>
            </div>

            <button
              type="button"
              onClick={() => setSubModal(null)}
              className="w-full min-h-[48px] rounded-xl text-sm font-bold flex items-center justify-center gap-1.5"
              style={primaryBtnStyle}>
              <BackChevron size={16} />
              <span>{t.closeBtn}</span>
            </button>
          </div>
        </MenuOverlay>
      )}
    </div>
  );
}
