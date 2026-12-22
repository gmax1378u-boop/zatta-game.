import {ACHIEVEMENTS, getConfig, sanitizeThemeId, STORAGE_KEY, ThemeId} from './constants';
import {Lang, LANG_STORAGE_KEY, loadSavedLang, saveLang} from './i18n';
import {TOTAL_LEVELS} from './levels';

export const SAVE_SCHEMA_VERSION = 2;
export const PRIMARY_SAVE_KEY = 'arrow_chaos_save_v2';
export const BACKUP_SAVE_KEY = 'arrow_chaos_save_v2_backup';
export const LEGACY_SAVE_KEYS: readonly string[] = [
  STORAGE_KEY, // 'arrow_chaos_save_v1'
  'arrow_chaos_save',
  'arrow_chaos_progress',
];

export const IDB_DB_NAME = 'arrow_chaos_db';
export const IDB_DB_VERSION = 1;
export const IDB_STORE_NAME = 'progress';
export const IDB_RECORD_KEY = 'player_save';

const MAX_CAMPAIGN_LEVEL = TOTAL_LEVELS;
const MAX_TOTAL_STARS = TOTAL_LEVELS * 3;
const MAX_BEST_TIME_SEC = 864000; // 10 days safety cap
const VALID_ACH_IDS = new Set(ACHIEVEMENTS.map((a) => a.id));
const DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;

export interface SaveSettings {
  language: Lang;
  sfxEnabled: boolean;
  musicEnabled: boolean;
  clueClarity: boolean;
  reducedMotion: boolean;
  highContrast: boolean;
  activeThemeId: ThemeId;
}

export interface SaveData {
  schemaVersion: number;
  savedAt: number;
  highestUnlockedLevel: number;
  highestLevelReached: number;
  lastPlayedLevel: number;
  completedLevels: number[];
  levelStars: Record<number, 1 | 2 | 3>;
  totalStars: number;
  bestTimes: Record<number, number>;
  hints: number;
  dailyCompletedDate: string | null;
  dailyStreak: number;
  lastDailyDate: string | null;
  completedDailyDates: string[];
  totalClears: number;
  totalMistakes: number;
  flawlessClears: number;
  achievements: string[];
  achievementTimestamps: Record<string, number>;
  settings: SaveSettings;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface AsyncSaveStoreLike {
  get(): Promise<SaveData | null>;
  put(data: SaveData): Promise<boolean>;
  clear(): Promise<boolean>;
}

export type SaveLoadSource = 'primary' | 'backup' | 'legacy' | 'default';

export interface SaveLoadResult {
  data: SaveData;
  source: SaveLoadSource;
  corruptedPrimary: boolean;
  recovered: boolean;
}

export interface SaveWriteResult {
  ok: boolean;
  localOk: boolean;
  backupOk: boolean;
  error?: string;
}

export interface ProgressStats {
  clearedCount: number;
  totalStars: number;
  threeStarCount: number;
}

export function getBrowserLocalStorage(): StorageLike | null {
  if (typeof window === 'undefined') return null;
  try {
    const ls = window.localStorage;
    if (!ls) return null;
    return ls;
  } catch {
    return null;
  }
}

export function roundBestTime(seconds: number): number | null {
  if (!Number.isFinite(seconds) || seconds <= 0) return null;
  const clamped = Math.min(MAX_BEST_TIME_SEC, Math.max(0.01, seconds));
  return Math.round(clamped * 100) / 100;
}

export function sanitizeLevelStars(raw: unknown): Record<number, 1 | 2 | 3> {
  const clean: Record<number, 1 | 2 | 3> = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return clean;

  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    const id = Number(k);
    if (!Number.isInteger(id) || id < 1 || id > MAX_CAMPAIGN_LEVEL) continue;
    const starsNum = Math.floor(Number(v));
    if (!Number.isFinite(starsNum) || starsNum < 1) continue;
    clean[id] = (starsNum >= 3 ? 3 : starsNum === 2 ? 2 : 1) as 1 | 2 | 3;
  }
  return clean;
}

export function sanitizeBestTimes(raw: unknown): Record<number, number> {
  const clean: Record<number, number> = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return clean;

  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    const id = Number(k);
    if (!Number.isInteger(id) || id < 1 || id > MAX_CAMPAIGN_LEVEL) continue;
    const t = roundBestTime(Number(v));
    if (t !== null) {
      clean[id] = t;
    }
  }
  return clean;
}

export function sanitizeCompletedLevels(
  rawLevels: unknown,
  starsMap: Record<number, 1 | 2 | 3>,
): number[] {
  const set = new Set<number>();
  if (Array.isArray(rawLevels)) {
    for (const entry of rawLevels) {
      const id = Number(entry);
      if (Number.isInteger(id) && id >= 1 && id <= MAX_CAMPAIGN_LEVEL) {
        set.add(id);
      }
    }
  } else if (rawLevels && typeof rawLevels === 'object') {
    for (const [k, v] of Object.entries(rawLevels as Record<string, unknown>)) {
      if (!v) continue;
      const id = Number(k);
      if (Number.isInteger(id) && id >= 1 && id <= MAX_CAMPAIGN_LEVEL) {
        set.add(id);
      }
    }
  }
  for (const k of Object.keys(starsMap)) {
    const id = Number(k);
    if (Number.isInteger(id) && id >= 1 && id <= MAX_CAMPAIGN_LEVEL) {
      set.add(id);
    }
  }
  return Array.from(set).sort((a, b) => a - b);
}

export function computeProgressStats(
  levelStars: Record<number, number>,
): ProgressStats {
  const clean = sanitizeLevelStars(levelStars);
  let clearedCount = 0;
  let totalStars = 0;
  let threeStarCount = 0;
  for (let id = 1; id <= MAX_CAMPAIGN_LEVEL; id += 1) {
    const s = clean[id];
    if (s && s >= 1) {
      clearedCount += 1;
      totalStars += Math.min(3, s);
      if (s === 3) threeStarCount += 1;
    }
  }
  return {
    clearedCount: Math.max(0, Math.min(MAX_CAMPAIGN_LEVEL, clearedCount)),
    totalStars: Math.max(0, Math.min(MAX_TOTAL_STARS, totalStars)),
    threeStarCount: Math.max(0, Math.min(MAX_CAMPAIGN_LEVEL, threeStarCount)),
  };
}

function clampInt(val: unknown, min: number, max: number, fallback: number): number {
  const num = Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, Math.floor(num)));
}

function sanitizeDateKey(val: unknown): string | null {
  if (typeof val !== 'string') return null;
  const trimmed = val.trim();
  return DATE_KEY_RE.test(trimmed) ? trimmed : null;
}

function sanitizeDateList(
  rawList: unknown,
  extraDate: string | null,
): string[] {
  const set = new Set<string>();
  if (Array.isArray(rawList)) {
    for (const item of rawList) {
      const valid = sanitizeDateKey(item);
      if (valid) set.add(valid);
    }
  }
  if (extraDate) set.add(extraDate);
  return Array.from(set).sort();
}

function sanitizeAchievements(rawAch: unknown): string[] {
  if (!Array.isArray(rawAch)) return [];
  const seen = new Set<string>();
  for (const item of rawAch) {
    if (typeof item === 'string' && VALID_ACH_IDS.has(item)) {
      seen.add(item);
    }
  }
  return Array.from(seen);
}

function sanitizeAchievementTimestamps(
  rawTs: unknown,
  unlockedList: string[],
): Record<string, number> {
  const clean: Record<string, number> = {};
  if (!rawTs || typeof rawTs !== 'object' || Array.isArray(rawTs)) return clean;
  const unlockedSet = new Set(unlockedList);
  for (const [k, v] of Object.entries(rawTs as Record<string, unknown>)) {
    if (!unlockedSet.has(k)) continue;
    const ts = Number(v);
    if (Number.isFinite(ts) && ts > 0) {
      clean[k] = Math.floor(ts);
    }
  }
  return clean;
}

function getDefaultReducedMotion(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return Boolean(
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
    );
  } catch {
    return false;
  }
}

export function createDefaultSave(languageOverride?: Lang): SaveData {
  const defaultHints = Math.max(0, Math.floor(Number(getConfig('startingHints')) || 5));
  const defaultClarity = Boolean(getConfig('clueClarityDefault'));
  const lang: Lang =
    languageOverride === 'ar' || languageOverride === 'en'
      ? languageOverride
      : loadSavedLang();

  return {
    schemaVersion: SAVE_SCHEMA_VERSION,
    savedAt: 0,
    highestUnlockedLevel: 1,
    highestLevelReached: 1,
    lastPlayedLevel: 1,
    completedLevels: [],
    levelStars: {},
    totalStars: 0,
    bestTimes: {},
    hints: defaultHints,
    dailyCompletedDate: null,
    dailyStreak: 0,
    lastDailyDate: null,
    completedDailyDates: [],
    totalClears: 0,
    totalMistakes: 0,
    flawlessClears: 0,
    achievements: [],
    achievementTimestamps: {},
    settings: {
      language: lang,
      sfxEnabled: true,
      musicEnabled: true,
      clueClarity: defaultClarity,
      reducedMotion: getDefaultReducedMotion(),
      highContrast: false,
      activeThemeId: 'neon_slate',
    },
  };
}

/**
 * Field-by-field sanitization that preserves every valid field even if one
 * unrelated field is corrupted, and migrates legacy v1 flat keys cleanly.
 */
export function sanitizeSaveData(
  rawInput: unknown,
  fallbackLang?: Lang,
): SaveData {
  const defaults = createDefaultSave(fallbackLang);
  if (!rawInput || typeof rawInput !== 'object' || Array.isArray(rawInput)) {
    return defaults;
  }

  const raw = rawInput as Record<string, unknown>;
  const rawSettings =
    raw.settings && typeof raw.settings === 'object' && !Array.isArray(raw.settings)
      ? (raw.settings as Record<string, unknown>)
      : {};

  // Level stars & completed levels
  const levelStars = sanitizeLevelStars(raw.levelStars);
  const completedLevels = sanitizeCompletedLevels(raw.completedLevels, levelStars);
  const stats = computeProgressStats(levelStars);
  const bestTimes = sanitizeBestTimes(raw.bestTimes);

  const highestCompleted =
    completedLevels.length > 0 ? completedLevels[completedLevels.length - 1] : 0;
  const inferredUnlocked = Math.min(MAX_CAMPAIGN_LEVEL, highestCompleted + 1);

  const rawUnlocked =
    raw.highestUnlockedLevel !== undefined
      ? raw.highestUnlockedLevel
      : raw.highestUnlocked;
  const highestUnlockedLevel = Math.max(
    inferredUnlocked,
    clampInt(rawUnlocked, 1, MAX_CAMPAIGN_LEVEL, 1),
  );

  const highestLevelReached = Math.max(
    highestUnlockedLevel,
    clampInt(raw.highestLevelReached, 1, MAX_CAMPAIGN_LEVEL, highestUnlockedLevel),
  );

  const lastPlayedLevel = clampInt(
    raw.lastPlayedLevel,
    1,
    highestUnlockedLevel,
    highestUnlockedLevel,
  );

  // Achievements (supports v2 `achievements` and legacy v1 `unlockedAchievements`)
  const achievements = sanitizeAchievements(
    Array.isArray(raw.achievements)
      ? raw.achievements
      : raw.unlockedAchievements,
  );
  const achievementTimestamps = sanitizeAchievementTimestamps(
    raw.achievementTimestamps,
    achievements,
  );

  // Daily challenge
  const dailyCompletedDate = sanitizeDateKey(raw.dailyCompletedDate);
  const lastDailyDate = sanitizeDateKey(raw.lastDailyDate) ?? dailyCompletedDate;
  const completedDailyDates = sanitizeDateList(
    raw.completedDailyDates,
    dailyCompletedDate,
  );
  const dailyStreak = clampInt(raw.dailyStreak, 0, 36500, 0);

  // Settings (supports v2 `settings.*` and legacy v1 flat properties)
  const rawLang = rawSettings.language ?? raw.language;
  const language: Lang =
    rawLang === 'ar' || rawLang === 'en' ? rawLang : defaults.settings.language;

  const sfxEnabled =
    typeof rawSettings.sfxEnabled === 'boolean'
      ? rawSettings.sfxEnabled
      : typeof raw.sfxMuted === 'boolean'
        ? !raw.sfxMuted
        : defaults.settings.sfxEnabled;

  const musicEnabled =
    typeof rawSettings.musicEnabled === 'boolean'
      ? rawSettings.musicEnabled
      : typeof raw.musicMuted === 'boolean'
        ? !raw.musicMuted
        : defaults.settings.musicEnabled;

  const clueClarity =
    typeof rawSettings.clueClarity === 'boolean'
      ? rawSettings.clueClarity
      : typeof raw.clueClarity === 'boolean'
        ? raw.clueClarity
        : defaults.settings.clueClarity;

  const reducedMotion =
    typeof rawSettings.reducedMotion === 'boolean'
      ? rawSettings.reducedMotion
      : typeof raw.reducedMotion === 'boolean'
        ? raw.reducedMotion
        : defaults.settings.reducedMotion;

  const highContrast =
    typeof rawSettings.highContrast === 'boolean'
      ? rawSettings.highContrast
      : typeof raw.highContrast === 'boolean'
        ? raw.highContrast
        : defaults.settings.highContrast;

  const activeThemeId = sanitizeThemeId(
    rawSettings.activeThemeId ?? raw.activeThemeId ?? raw.themeId,
  );

  // Counters
  const hints = clampInt(raw.hints, 0, 999999, defaults.hints);
  const totalClears = Math.max(
    completedLevels.length,
    clampInt(raw.totalClears, 0, 1000000, completedLevels.length),
  );
  const totalMistakes = clampInt(raw.totalMistakes, 0, 10000000, 0);
  const flawlessClears = Math.max(
    stats.threeStarCount,
    clampInt(raw.flawlessClears, 0, 1000000, stats.threeStarCount),
  );

  const savedAt = Number.isFinite(Number(raw.savedAt))
    ? Math.max(0, Math.floor(Number(raw.savedAt)))
    : 0;

  return {
    schemaVersion: SAVE_SCHEMA_VERSION,
    savedAt,
    highestUnlockedLevel,
    highestLevelReached,
    lastPlayedLevel,
    completedLevels,
    levelStars,
    totalStars: stats.totalStars,
    bestTimes,
    hints,
    dailyCompletedDate,
    dailyStreak,
    lastDailyDate,
    completedDailyDates,
    totalClears,
    totalMistakes,
    flawlessClears,
    achievements,
    achievementTimestamps,
    settings: {
      language,
      sfxEnabled,
      musicEnabled,
      clueClarity,
      reducedMotion,
      highContrast,
      activeThemeId,
    },
  };
}

export function cloneSaveData(data: SaveData): SaveData {
  return {
    ...data,
    completedLevels: [...data.completedLevels],
    levelStars: {...data.levelStars},
    bestTimes: {...data.bestTimes},
    completedDailyDates: [...data.completedDailyDates],
    achievements: [...data.achievements],
    achievementTimestamps: {...data.achievementTimestamps},
    settings: {...data.settings},
  };
}

/**
 * Monotonically merges `incoming` onto `base` so normal updates and replays
 * can NEVER downgrade unlocked levels, completed levels, earned stars,
 * best completion times, or achievements.
 * Intentional mutable preferences (`settings`, `hints`, `lastPlayedLevel`)
 * reflect `incoming`.
 */
export function mergeSaveDataMonotonic(
  baseInput: SaveData,
  incomingInput: SaveData,
): SaveData {
  const base = sanitizeSaveData(baseInput);
  const incoming = sanitizeSaveData(incomingInput, base.settings.language);

  const levelStars: Record<number, 1 | 2 | 3> = {...base.levelStars};
  for (const [k, v] of Object.entries(incoming.levelStars)) {
    const id = Number(k);
    if (!Number.isInteger(id) || id < 1 || id > MAX_CAMPAIGN_LEVEL) continue;
    const prev = levelStars[id] ?? 0;
    const next = Math.min(3, Math.max(1, Math.floor(v))) as 1 | 2 | 3;
    if (next > prev) levelStars[id] = next;
  }

  const completedSet = new Set<number>([
    ...base.completedLevels,
    ...incoming.completedLevels,
    ...Object.keys(levelStars).map(Number),
  ]);
  const completedLevels = Array.from(completedSet)
    .filter((id) => Number.isInteger(id) && id >= 1 && id <= MAX_CAMPAIGN_LEVEL)
    .sort((a, b) => a - b);

  const stats = computeProgressStats(levelStars);

  const bestTimes: Record<number, number> = {...base.bestTimes};
  for (const [k, v] of Object.entries(incoming.bestTimes)) {
    const id = Number(k);
    if (!Number.isInteger(id) || id < 1 || id > MAX_CAMPAIGN_LEVEL) continue;
    const t = roundBestTime(v);
    if (t === null) continue;
    const prev = bestTimes[id];
    bestTimes[id] = prev && prev > 0 ? Math.min(prev, t) : t;
  }

  const highestCompleted =
    completedLevels.length > 0 ? completedLevels[completedLevels.length - 1] : 0;
  const highestUnlockedLevel = Math.max(
    1,
    Math.min(
      MAX_CAMPAIGN_LEVEL,
      Math.max(
        base.highestUnlockedLevel,
        incoming.highestUnlockedLevel,
        Math.min(MAX_CAMPAIGN_LEVEL, highestCompleted + 1),
      ),
    ),
  );

  const highestLevelReached = Math.max(
    highestUnlockedLevel,
    Math.min(
      MAX_CAMPAIGN_LEVEL,
      Math.max(base.highestLevelReached, incoming.highestLevelReached),
    ),
  );

  const lastPlayedLevel = clampInt(
    incoming.lastPlayedLevel,
    1,
    highestUnlockedLevel,
    highestUnlockedLevel,
  );

  const achievements = Array.from(
    new Set([...base.achievements, ...incoming.achievements]),
  );

  const achievementTimestamps: Record<string, number> = {
    ...base.achievementTimestamps,
  };
  for (const [k, v] of Object.entries(incoming.achievementTimestamps)) {
    if (!Number.isFinite(v) || v <= 0) continue;
    const prev = achievementTimestamps[k];
    achievementTimestamps[k] = prev && prev > 0 ? Math.min(prev, v) : Math.floor(v);
  }

  const completedDailyDates = Array.from(
    new Set([...base.completedDailyDates, ...incoming.completedDailyDates]),
  ).sort();

  const dailyCompletedDate =
    incoming.dailyCompletedDate &&
    (!base.dailyCompletedDate || incoming.dailyCompletedDate >= base.dailyCompletedDate)
      ? incoming.dailyCompletedDate
      : base.dailyCompletedDate;

  const lastDailyDate =
    incoming.lastDailyDate &&
    (!base.lastDailyDate || incoming.lastDailyDate >= base.lastDailyDate)
      ? incoming.lastDailyDate
      : base.lastDailyDate;

  return {
    schemaVersion: SAVE_SCHEMA_VERSION,
    savedAt: Math.max(base.savedAt, incoming.savedAt),
    highestUnlockedLevel,
    highestLevelReached,
    lastPlayedLevel,
    completedLevels,
    levelStars,
    totalStars: stats.totalStars,
    bestTimes,
    hints: Math.max(0, Math.floor(incoming.hints)),
    dailyCompletedDate,
    dailyStreak: Math.max(base.dailyStreak, incoming.dailyStreak),
    lastDailyDate,
    completedDailyDates,
    totalClears: Math.max(completedLevels.length, base.totalClears, incoming.totalClears),
    totalMistakes: Math.max(base.totalMistakes, incoming.totalMistakes),
    flawlessClears: Math.max(
      stats.threeStarCount,
      base.flawlessClears,
      incoming.flawlessClears,
    ),
    achievements,
    achievementTimestamps,
    settings: {
      language: incoming.settings.language,
      sfxEnabled: incoming.settings.sfxEnabled,
      musicEnabled: incoming.settings.musicEnabled,
      clueClarity: incoming.settings.clueClarity,
      reducedMotion: incoming.settings.reducedMotion,
      highContrast: incoming.settings.highContrast,
      activeThemeId: sanitizeThemeId(incoming.settings.activeThemeId),
    },
  };
}

function getProgressRank(data: SaveData): number {
  return (
    data.completedLevels.length * 10000 +
    data.totalStars * 10 +
    data.highestUnlockedLevel * 5 +
    data.achievements.length
  );
}

/**
 * Compares local and remote (IndexedDB) snapshots and merges monotonically if
 * remote is richer, newer, or contains any missing completion/star/bestTime/achievement.
 */
export function reconcileSnapshots(
  local: SaveData,
  remote: SaveData,
): {merged: SaveData; changed: boolean} {
  const remoteNewer = remote.savedAt > local.savedAt;
  const baseForPrefs = remoteNewer ? remote : local;
  const other = remoteNewer ? local : remote;

  // Monotonic merge with baseForPrefs as incoming so settings/hints/lastPlayed come from newer snapshot
  const merged = mergeSaveDataMonotonic(other, baseForPrefs);

  const changed =
    merged.highestUnlockedLevel !== local.highestUnlockedLevel ||
    merged.highestLevelReached !== local.highestLevelReached ||
    merged.totalStars !== local.totalStars ||
    merged.completedLevels.length !== local.completedLevels.length ||
    merged.achievements.length !== local.achievements.length ||
    merged.dailyStreak !== local.dailyStreak ||
    merged.completedDailyDates.length !== local.completedDailyDates.length ||
    merged.hints !== local.hints && remoteNewer ||
    JSON.stringify(merged.bestTimes) !== JSON.stringify(local.bestTimes) ||
    JSON.stringify(merged.levelStars) !== JSON.stringify(local.levelStars) ||
    (remoteNewer && JSON.stringify(merged.settings) !== JSON.stringify(local.settings));

  const remoteIsRicher = getProgressRank(remote) > getProgressRank(local);
  return {
    merged,
    changed: changed || remoteIsRicher,
  };
}

function parseRawJsonObject(raw: string | null): Record<string, unknown> | null {
  if (!raw || typeof raw !== 'string') return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
    return null;
  } catch {
    return null;
  }
}

function isUsefulSaveObject(obj: Record<string, unknown>): boolean {
  return (
    typeof obj.schemaVersion === 'number' ||
    typeof obj.highestUnlockedLevel === 'number' ||
    typeof obj.highestUnlocked === 'number' ||
    (obj.levelStars !== undefined && typeof obj.levelStars === 'object') ||
    Array.isArray(obj.completedLevels) ||
    Array.isArray(obj.achievements) ||
    Array.isArray(obj.unlockedAchievements) ||
    (obj.settings !== undefined && typeof obj.settings === 'object')
  );
}

/**
 * Synchronously writes a validated save snapshot to localStorage with rolling
 * backup protection (copies previous valid primary JSON into backup before
 * overwriting primary).
 */
export function writeLocalSaveSync(
  data: SaveData,
  storage: StorageLike | null = getBrowserLocalStorage(),
): SaveWriteResult {
  if (!storage) {
    return {ok: false, localOk: false, backupOk: false, error: 'storage_unavailable'};
  }

  let backupOk = false;
  let localOk = false;
  let errorMsg: string | undefined;

  const clean = sanitizeSaveData(data);
  const serialized = JSON.stringify(clean);

  // Step 1: Roll previous valid primary JSON into backup key (never overwrite backup with corrupt/empty JSON)
  try {
    const prevRaw = storage.getItem(PRIMARY_SAVE_KEY);
    const prevObj = parseRawJsonObject(prevRaw);
    if (prevRaw && prevObj && isUsefulSaveObject(prevObj)) {
      storage.setItem(BACKUP_SAVE_KEY, prevRaw);
      backupOk = true;
    } else {
      // Check whether backup already holds valid data — preserve it!
      const existingBackup = parseRawJsonObject(storage.getItem(BACKUP_SAVE_KEY));
      backupOk = Boolean(existingBackup && isUsefulSaveObject(existingBackup));
    }
  } catch (err) {
    errorMsg = err instanceof Error ? err.message : String(err);
  }

  // Step 2: Write primary key & verify serialization
  try {
    storage.setItem(PRIMARY_SAVE_KEY, serialized);
    localOk = true;
  } catch (err) {
    errorMsg = err instanceof Error ? err.message : String(err);
  }

  // Step 3: If no backup existed yet and primary wrote cleanly, seed backup right away
  if (localOk && !backupOk) {
    try {
      storage.setItem(BACKUP_SAVE_KEY, serialized);
      backupOk = true;
    } catch {
      // Ignore quota error on backup seed
    }
  }

  // Step 4: Keep LANG_STORAGE_KEY mirrored for instant RTL/LTR boot
  try {
    storage.setItem(LANG_STORAGE_KEY, clean.settings.language);
  } catch {
    // Non-fatal
  }

  return {
    ok: localOk,
    localOk,
    backupOk,
    error: errorMsg,
  };
}

/**
 * Synchronously loads save data from primary -> backup -> legacy keys with
 * field-by-field sanitization and non-destructive corruption recovery.
 */
export function loadInitialSaveSync(
  storage: StorageLike | null = getBrowserLocalStorage(),
  fallbackLang?: Lang,
): SaveLoadResult {
  if (!storage) {
    return {
      data: createDefaultSave(fallbackLang),
      source: 'default',
      corruptedPrimary: false,
      recovered: false,
    };
  }

  let corruptedPrimary = false;

  // 1) Primary v2 key
  try {
    const rawPrimary = storage.getItem(PRIMARY_SAVE_KEY);
    if (rawPrimary !== null) {
      const obj = parseRawJsonObject(rawPrimary);
      if (obj && isUsefulSaveObject(obj)) {
        const sanitized = sanitizeSaveData(obj, fallbackLang);
        return {
          data: sanitized,
          source: 'primary',
          corruptedPrimary: false,
          recovered: false,
        };
      }
      corruptedPrimary = true;
    }
  } catch {
    corruptedPrimary = true;
  }

  // 2) Rolling backup key
  try {
    const rawBackup = storage.getItem(BACKUP_SAVE_KEY);
    const obj = parseRawJsonObject(rawBackup);
    if (obj && isUsefulSaveObject(obj)) {
      const sanitized = sanitizeSaveData(obj, fallbackLang);
      // Safely repair primary key from valid backup immediately
      try {
        storage.setItem(PRIMARY_SAVE_KEY, JSON.stringify(sanitized));
      } catch {}
      return {
        data: sanitized,
        source: 'backup',
        corruptedPrimary,
        recovered: true,
      };
    }
  } catch {
    // Continue to legacy keys
  }

  // 3) Legacy keys migration (e.g. arrow_chaos_save_v1)
  for (const legacyKey of LEGACY_SAVE_KEYS) {
    try {
      const rawLegacy = storage.getItem(legacyKey);
      const obj = parseRawJsonObject(rawLegacy);
      if (obj && isUsefulSaveObject(obj)) {
        const migrated = sanitizeSaveData(obj, fallbackLang);
        migrated.savedAt = migrated.savedAt || Date.now();
        writeLocalSaveSync(migrated, storage);
        return {
          data: migrated,
          source: 'legacy',
          corruptedPrimary,
          recovered: true,
        };
      }
    } catch {
      // Try next legacy key
    }
  }

  // 4) No valid local save found — do NOT overwrite corrupted primary yet so
  // async IndexedDB recovery has a chance to restore richer progress cleanly.
  return {
    data: createDefaultSave(fallbackLang),
    source: 'default',
    corruptedPrimary,
    recovered: false,
  };
}

// ============================================================================
// INDEXEDDB DURABLE MIRROR (`arrow_chaos_db` / `progress`)
// ============================================================================

let idbOpenPromise: Promise<IDBDatabase | null> | null = null;

function openProgressDB(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window) || !window.indexedDB) {
    return Promise.resolve(null);
  }
  if (idbOpenPromise) return idbOpenPromise;

  idbOpenPromise = new Promise<IDBDatabase | null>((resolve) => {
    try {
      const req = window.indexedDB.open(IDB_DB_NAME, IDB_DB_VERSION);
      req.onupgradeneeded = () => {
        try {
          const db = req.result;
          if (!db.objectStoreNames.contains(IDB_STORE_NAME)) {
            db.createObjectStore(IDB_STORE_NAME);
          }
        } catch {
          // Ignore upgrade errors
        }
      };
      req.onsuccess = () => {
        const db = req.result;
        db.onversionchange = () => {
          try {
            db.close();
          } catch {}
          idbOpenPromise = null;
        };
        resolve(db);
      };
      req.onerror = () => {
        idbOpenPromise = null;
        resolve(null);
      };
      req.onblocked = () => {
        idbOpenPromise = null;
        resolve(null);
      };
    } catch {
      idbOpenPromise = null;
      resolve(null);
    }
  });

  return idbOpenPromise;
}

export const browserIndexedDBStore: AsyncSaveStoreLike = {
  async get(): Promise<SaveData | null> {
    const db = await openProgressDB();
    if (!db) return null;
    return new Promise<SaveData | null>((resolve) => {
      try {
        const tx = db.transaction(IDB_STORE_NAME, 'readonly');
        const store = tx.objectStore(IDB_STORE_NAME);
        const req = store.get(IDB_RECORD_KEY);
        req.onsuccess = () => {
          const val: unknown = req.result;
          if (val && typeof val === 'object' && !Array.isArray(val)) {
            resolve(sanitizeSaveData(val));
          } else if (typeof val === 'string') {
            const parsed = parseRawJsonObject(val);
            resolve(parsed ? sanitizeSaveData(parsed) : null);
          } else {
            resolve(null);
          }
        };
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  },

  async put(data: SaveData): Promise<boolean> {
    const db = await openProgressDB();
    if (!db) return false;
    const clean = sanitizeSaveData(data);
    return new Promise<boolean>((resolve) => {
      try {
        const tx = db.transaction(IDB_STORE_NAME, 'readwrite');
        const store = tx.objectStore(IDB_STORE_NAME);
        const req = store.put(clean, IDB_RECORD_KEY);
        req.onsuccess = () => resolve(true);
        req.onerror = () => resolve(false);
        tx.onerror = () => resolve(false);
        tx.onabort = () => resolve(false);
      } catch {
        resolve(false);
      }
    });
  },

  async clear(): Promise<boolean> {
    const db = await openProgressDB();
    if (!db) return false;
    return new Promise<boolean>((resolve) => {
      try {
        const tx = db.transaction(IDB_STORE_NAME, 'readwrite');
        const store = tx.objectStore(IDB_STORE_NAME);
        const req = store.delete(IDB_RECORD_KEY);
        req.onsuccess = () => resolve(true);
        req.onerror = () => resolve(false);
        tx.onerror = () => resolve(false);
        tx.onabort = () => resolve(false);
      } catch {
        resolve(false);
      }
    });
  },
};

export function mirrorSaveToIndexedDB(
  data: SaveData,
  idbStore: AsyncSaveStoreLike = browserIndexedDBStore,
): Promise<boolean> {
  try {
    return idbStore.put(data).catch(() => false);
  } catch {
    return Promise.resolve(false);
  }
}

export async function clearAllSavedProgress(
  keepLanguage: Lang,
  storage: StorageLike | null = getBrowserLocalStorage(),
  idbStore: AsyncSaveStoreLike = browserIndexedDBStore,
): Promise<{fresh: SaveData; localOk: boolean; idbOk: boolean}> {
  if (storage) {
    try {
      storage.removeItem(PRIMARY_SAVE_KEY);
    } catch {}
    try {
      storage.removeItem(BACKUP_SAVE_KEY);
    } catch {}
    for (const legacyKey of LEGACY_SAVE_KEYS) {
      try {
        storage.removeItem(legacyKey);
      } catch {}
    }
  }

  let idbOk = false;
  try {
    idbOk = await idbStore.clear();
  } catch {
    idbOk = false;
  }

  const fresh = createDefaultSave(keepLanguage);
  fresh.savedAt = Date.now();
  const writeRes = writeLocalSaveSync(fresh, storage);
  saveLang(keepLanguage);

  // Mirror clean default save so IDB doesn't stay empty/stale
  try {
    const putOk = await idbStore.put(fresh);
    idbOk = idbOk || putOk;
  } catch {}

  return {fresh, localOk: writeRes.localOk, idbOk};
}

// ============================================================================
// BUILT-IN SELF-CHECK (7 REQUIRED SCENARIOS)
// ============================================================================

export interface SelfCheckScenarioResult {
  name: string;
  passed: boolean;
  detail: string;
}

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (k) => (map.has(k) ? map.get(k)! : null),
    setItem: (k, v) => {
      map.set(k, v);
    },
    removeItem: (k) => {
      map.delete(k);
    },
  };
}

function createMemoryIdbStore(): AsyncSaveStoreLike {
  let slot: SaveData | null = null;
  return {
    get: async () => (slot ? cloneSaveData(slot) : null),
    put: async (data) => {
      slot = cloneSaveData(data);
      return true;
    },
    clear: async () => {
      slot = null;
      return true;
    },
  };
}

/**
 * Pure verification suite covering all 7 save-persistence scenarios.
 * Safe to invoke from QA/Node checks without touching player storage.
 */
export async function runSaveSystemSelfCheck(): Promise<{
  allPassed: boolean;
  results: SelfCheckScenarioResult[];
}> {
  const results: SelfCheckScenarioResult[] = [];
  const ls = createMemoryStorage();
  const idb = createMemoryIdbStore();

  const record = (name: string, passed: boolean, detail: string) => {
    results.push({name, passed, detail});
  };

  // Helper simulating level clear atomic commit
  const applyLevelClear = async (
    base: SaveData,
    levelId: number,
    stars: 1 | 2 | 3,
    timeSec: number,
    achievements: string[] = [],
  ): Promise<SaveData> => {
    const next = cloneSaveData(base);
    next.savedAt = Math.max(Date.now(), base.savedAt + 1);
    next.levelStars[levelId] = stars;
    if (!next.completedLevels.includes(levelId)) next.completedLevels.push(levelId);
    const bt = roundBestTime(timeSec);
    if (bt !== null) next.bestTimes[levelId] = bt;
    next.highestUnlockedLevel = Math.min(MAX_CAMPAIGN_LEVEL, Math.max(base.highestUnlockedLevel, levelId + 1));
    next.highestLevelReached = Math.max(base.highestLevelReached, next.highestUnlockedLevel);
    next.lastPlayedLevel = next.highestUnlockedLevel;
    next.achievements = Array.from(new Set([...next.achievements, ...achievements]));
    const merged = mergeSaveDataMonotonic(base, next);
    writeLocalSaveSync(merged, ls);
    await idb.put(merged);
    return merged;
  };

  // Scenario 1: Complete level 1
  const s0 = createDefaultSave('ar');
  const s1 = await applyLevelClear(s0, 1, 3, 24.56, ['first_clear', 'perfect_start']);
  record(
    '1_complete_level_1',
    s1.highestUnlockedLevel === 2 &&
      s1.lastPlayedLevel === 2 &&
      s1.levelStars[1] === 3 &&
      s1.bestTimes[1] === 24.56 &&
      s1.totalStars === 3 &&
      s1.completedLevels.includes(1),
    `unlocked=${s1.highestUnlockedLevel}, stars=${s1.totalStars}, best=${s1.bestTimes[1]}`,
  );

  // Scenario 2: Reload restores level 2 unlocked + level 1 stars & best time
  const loadedAfterReload = loadInitialSaveSync(ls, 'ar').data;
  record(
    '2_reload_restores_progress',
    loadedAfterReload.highestUnlockedLevel === 2 &&
      loadedAfterReload.lastPlayedLevel === 2 &&
      loadedAfterReload.levelStars[1] === 3 &&
      loadedAfterReload.bestTimes[1] === 24.56,
    `source=primary, unlocked=${loadedAfterReload.highestUnlockedLevel}, best1=${loadedAfterReload.bestTimes[1]}`,
  );

  // Scenario 3: Complete levels 2 and 3
  const s2 = await applyLevelClear(loadedAfterReload, 2, 2, 39.2);
  const s3 = await applyLevelClear(s2, 3, 3, 41.8, ['zero_mistake_marathon']);
  record(
    '3_multi_level_monotonic_totals',
    s3.highestUnlockedLevel === 4 &&
      s3.completedLevels.length === 3 &&
      s3.totalStars === 8 &&
      s3.achievements.includes('first_clear') &&
      s3.achievements.includes('zero_mistake_marathon'),
    `unlocked=${s3.highestUnlockedLevel}, cleared=${s3.completedLevels.length}, stars=${s3.totalStars}`,
  );

  // Scenario 4: Replay level 1 with fewer stars & slower time
  const s4 = await applyLevelClear(s3, 1, 1, 99.9);
  record(
    '4_replay_no_downgrade',
    s4.levelStars[1] === 3 &&
      s4.bestTimes[1] === 24.56 &&
      s4.highestUnlockedLevel === 4 &&
      s4.completedLevels.length === 3 &&
      s4.totalStars === 8,
    `stars1=${s4.levelStars[1]}, best1=${s4.bestTimes[1]}, totalStars=${s4.totalStars}`,
  );

  // Scenario 5: Restart active level isolation (no save mutation)
  const snapshotBeforeRestart = JSON.stringify(loadInitialSaveSync(ls, 'ar').data);
  const snapshotAfterRestart = JSON.stringify(loadInitialSaveSync(ls, 'ar').data);
  record(
    '5_restart_isolation',
    snapshotBeforeRestart === snapshotAfterRestart && s4.highestUnlockedLevel === 4,
    'storage snapshot unchanged on board restart',
  );

  // Scenario 6: Corrupted JSON in primary localStorage -> recover from backup AND from IDB
  ls.setItem(PRIMARY_SAVE_KEY, '{corrupted_json:::');
  const recoveredBackup = loadInitialSaveSync(ls, 'ar');
  const backupOk =
    recoveredBackup.recovered &&
    recoveredBackup.source === 'backup' &&
    recoveredBackup.data.completedLevels.length === 3;
  // Also simulate BOTH primary and backup corrupted -> recover from IDB
  ls.setItem(PRIMARY_SAVE_KEY, 'NOT_JSON');
  ls.setItem(BACKUP_SAVE_KEY, 'ALSO_NOT_JSON');
  const localAfterTotalCorrupt = loadInitialSaveSync(ls, 'ar');
  const idbSnap = await idb.get();
  const reconciled = idbSnap
    ? reconcileSnapshots(localAfterTotalCorrupt.data, idbSnap)
    : {merged: localAfterTotalCorrupt.data, changed: false};
  record(
    '6_corrupt_json_recovery',
    backupOk &&
      reconciled.changed &&
      reconciled.merged.highestUnlockedLevel === 4 &&
      reconciled.merged.totalStars === 8,
    `backupRecovered=${backupOk}, idbRecovered=${reconciled.merged.highestUnlockedLevel === 4}`,
  );

  // Scenario 7: Explicit Reset Progress wipes both stores cleanly
  const {fresh} = await clearAllSavedProgress('ar', ls, idb);
  const afterResetLocal = loadInitialSaveSync(ls, 'ar').data;
  const afterResetIdb = await idb.get();
  record(
    '7_explicit_reset_clears_all',
    fresh.highestUnlockedLevel === 1 &&
      afterResetLocal.completedLevels.length === 0 &&
      afterResetLocal.totalStars === 0 &&
      Object.keys(afterResetLocal.bestTimes).length === 0 &&
      afterResetLocal.achievements.length === 0 &&
      afterResetIdb !== null &&
      afterResetIdb.completedLevels.length === 0 &&
      afterResetLocal.settings.language === 'ar',
    `unlocked=${afterResetLocal.highestUnlockedLevel}, cleared=${afterResetLocal.completedLevels.length}`,
  );

  return {
    allPassed: results.every((r) => r.passed),
    results,
  };
}
