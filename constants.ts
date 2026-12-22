import {SpriteConfig} from './utils/helper';

/**
 * Configuration for Arrow Chaos (Dark Mode & Neon Polyline Overhaul).
 */
export const CONFIG = {
  // Core game initialization values
  title: {
    value: 'Arrow Chaos',
    type: 'string',
    label: 'Game Title',
    group: 'GAME',
  },
  playerSprite: {
    value: undefined as SpriteConfig | undefined,
    type: 'sprite',
    label: 'Player Sprite',
    group: 'Visuals',
  },
  baseCanvasWidth: {
    value: 1376,
    type: 'number',
    label: 'Base Canvas Width',
    group: 'GAME',
  },
  baseCanvasHeight: {
    value: 768,
    type: 'number',
    label: 'Base Canvas Height',
    group: 'GAME',
  },

  // System Constants for the fixed loop
  targetFPS: {
    value: 60,
    type: 'number',
    label: 'Target FPS',
    group: 'SYSTEM',
  },
  stepMs: {
    value: 1000 / 60,
    type: 'number',
    label: 'Step MS',
    group: 'SYSTEM',
  },
  maxSubSteps: {
    value: 5,
    type: 'number',
    label: 'Max Sub Steps',
    group: 'SYSTEM',
  },

  // Thematic palette defaults (Deep Charcoal-Navy & Neon)
  backgroundColor: {
    value: '#12161f',
    type: 'color',
    label: 'Background Color',
    group: 'THEME',
  },
  primaryColor: {
    value: '#38BDF8',
    type: 'color',
    label: 'Primary Color',
    group: 'THEME',
  },
  accentColor: {
    value: '#FACC15',
    type: 'color',
    label: 'Accent Color',
    group: 'THEME',
  },
  errorColor: {
    value: '#F87171',
    type: 'color',
    label: 'Error Color',
    group: 'THEME',
  },
  secondaryColor: {
    value: '#252c3b',
    type: 'color',
    label: 'Secondary Color',
    group: 'THEME',
  },
  fontFamily: {
    value: '"Noto Sans Arabic", "DM Sans", system-ui, -apple-system, sans-serif',
    type: 'string',
    label: 'Font Family',
    group: 'THEME',
  },

  // Audio defaults
  defaultMusicVolume: {
    value: 0.22,
    type: 'number',
    label: 'Default Music Volume',
    group: 'AUDIO',
  },
  defaultSfxVolume: {
    value: 0.55,
    type: 'number',
    label: 'Default SFX Volume',
    group: 'AUDIO',
  },

  // Puzzle Rules & Tuning (Exposed subset in playground_config.json)
  totalLevels: {
    value: 1000,
    type: 'number',
    label: 'Total Levels',
    group: 'Rules',
  },
  startingHints: {
    value: 5,
    type: 'number',
    label: 'Starting Hints',
    group: 'Rules',
  },
  twoStarMaxMistakes: {
    value: 2,
    type: 'number',
    label: 'Two-Star Max Mistakes',
    group: 'Rules',
  },
  scorePerArrow: {
    value: 100,
    type: 'number',
    label: 'Score Per Arrow',
    group: 'Rules',
  },
  flawlessBonus: {
    value: 250,
    type: 'number',
    label: 'Flawless Level Bonus',
    group: 'Rules',
  },
  clueClarityDefault: {
    value: false,
    type: 'boolean',
    label: 'High Trace Glow',
    group: 'Rules',
  },
  exitAnimDurationSec: {
    value: 0.42,
    type: 'number',
    label: 'Arrow Exit Duration (s)',
    group: 'Grid',
  },
  recoilDurationSec: {
    value: 0.4,
    type: 'number',
    label: 'Blocked Recoil Duration (s)',
    group: 'Grid',
  },
  cellGapRatio: {
    value: 0.0,
    type: 'number',
    label: 'Cell Gap Ratio',
    group: 'Grid',
  },
  pathWidthRatio: {
    value: 0.27,
    type: 'number',
    label: 'Polyline Stroke Ratio',
    group: 'Grid',
  },
  troughWidthRatio: {
    value: 0.43,
    type: 'number',
    label: 'Trough Channel Ratio',
    group: 'Grid',
  },
  cornerRadiusRatio: {
    value: 0.24,
    type: 'number',
    label: 'Bend Corner Radius Ratio',
    group: 'Grid',
  },

  // Assets metadata (Exact dimensions & aspect ratios from read_assets_metadata)
  assetBgIvoryAspectRatio: {
    value: 1376 / 768,
    type: 'number',
    label: 'Background Aspect Ratio',
    group: 'ASSETS',
  },
  assetBgIvoryWidth: {
    value: 1376,
    type: 'number',
    label: 'Background Width',
    group: 'ASSETS',
  },
  assetBgIvoryHeight: {
    value: 768,
    type: 'number',
    label: 'Background Height',
    group: 'ASSETS',
  },
  assetBrandEmblemAspectRatio: {
    value: 620 / 619,
    type: 'number',
    label: 'Brand Emblem Aspect Ratio',
    group: 'ASSETS',
  },
  assetBrandEmblemWidth: {
    value: 620,
    type: 'number',
    label: 'Brand Emblem Width',
    group: 'ASSETS',
  },
  assetBrandEmblemHeight: {
    value: 619,
    type: 'number',
    label: 'Brand Emblem Height',
    group: 'ASSETS',
  },
  assetAchievementSealAspectRatio: {
    value: 1.003,
    type: 'number',
    label: 'Achievement Seal Aspect Ratio',
    group: 'ASSETS',
  },
  assetAchievementSealWidth: {
    value: 622,
    type: 'number',
    label: 'Achievement Seal Width',
    group: 'ASSETS',
  },
  assetAchievementSealHeight: {
    value: 622,
    type: 'number',
    label: 'Achievement Seal Height',
    group: 'ASSETS',
  },
  assetUiStarGoldAspectRatio: {
    value: 1.058,
    type: 'number',
    label: 'Gold Star Aspect Ratio',
    group: 'ASSETS',
  },
  assetUiStarGoldWidth: {
    value: 588,
    type: 'number',
    label: 'Gold Star Width',
    group: 'ASSETS',
  },
  assetUiStarGoldHeight: {
    value: 557,
    type: 'number',
    label: 'Gold Star Height',
    group: 'ASSETS',
  },
  assetHintSparkAspectRatio: {
    value: 1.024,
    type: 'number',
    label: 'Hint Spark Aspect Ratio',
    group: 'ASSETS',
  },
  assetHintSparkFrameSize: {
    value: 512,
    type: 'number',
    label: 'Hint Spark Frame Size',
    group: 'ASSETS',
  },
  assetSwitchAuraAspectRatio: {
    value: 1.019,
    type: 'number',
    label: 'Switch Aura Aspect Ratio',
    group: 'ASSETS',
  },
  assetSwitchAuraFrameSize: {
    value: 512,
    type: 'number',
    label: 'Switch Aura Frame Size',
    group: 'ASSETS',
  },
  assetArrowHeadWidth: {
    value: 668,
    type: 'number',
    label: 'Arrowhead Asset Width',
    group: 'ASSETS',
  },
  assetArrowHeadHeight: {
    value: 551,
    type: 'number',
    label: 'Arrowhead Asset Height',
    group: 'ASSETS',
  },
  assetArrowHeadAspectRatio: {
    value: 1.213,
    type: 'number',
    label: 'Arrowhead Aspect Ratio',
    group: 'ASSETS',
  },
  assetArrowTailWidth: {
    value: 694,
    type: 'number',
    label: 'Tail Cap Asset Width',
    group: 'ASSETS',
  },
  assetArrowTailHeight: {
    value: 695,
    type: 'number',
    label: 'Tail Cap Asset Height',
    group: 'ASSETS',
  },
  assetArrowTailAspectRatio: {
    value: 1.0,
    type: 'number',
    label: 'Tail Cap Aspect Ratio',
    group: 'ASSETS',
  },
  assetMazeBoardWidth: {
    value: 1376,
    type: 'number',
    label: 'Maze Board Surface Width',
    group: 'ASSETS',
  },
  assetMazeBoardHeight: {
    value: 768,
    type: 'number',
    label: 'Maze Board Surface Height',
    group: 'ASSETS',
  },
  assetMazeBoardAspectRatio: {
    value: 1376 / 768,
    type: 'number',
    label: 'Maze Board Surface Aspect Ratio',
    group: 'ASSETS',
  },
};

// Merge customized config values if present (injected by Playground)
const {playgroundConfig} = globalThis as {
  playgroundConfig?: Record<string, unknown>;
};
if (playgroundConfig) {
  for (const [key, value] of Object.entries(playgroundConfig)) {
    if (key in CONFIG) {
      Object.assign(CONFIG[key as keyof typeof CONFIG], {value});
    }
  }
}

export type ConfigKey = keyof typeof CONFIG;

export function getConfig<K extends ConfigKey>(
  key: K,
): (typeof CONFIG)[K]['value'] {
  return CONFIG[key].value;
}

export const PRESETS = {};

// --- Editorial Typography & Shared Theme Definitions ---

export const DISPLAY_FONT = '"Noto Sans Arabic", "Space Grotesk", "DM Sans", system-ui, sans-serif';
export const SANS_FONT = '"Noto Sans Arabic", "DM Sans", system-ui, -apple-system, sans-serif';
export const MONO_FONT = '"JetBrains Mono", "Noto Sans Arabic", ui-monospace, monospace';

export const NEON_ARROW_COLORS = [
  '#38BDF8', // Neon Blue
  '#F87171', // Vivid Red
  '#FACC15', // Bright Yellow
  '#F8FAFC', // Crisp White
  '#34D399', // Crisp Emerald (adjacent separation)
] as const;

export type ThemeId =
  | 'neon_slate'
  | 'midnight_cyan'
  | 'carbon_ember'
  | 'obsidian_gold';

export interface BoardTheme {
  id: ThemeId;
  name: string;
  unlockStars: number;
  isDark: boolean;
  bg: string;
  bgTintAlpha: number;
  bgTintColor: string;
  boardFrame: string;
  boardPlateFill: string;
  boardFrameBorder: string;
  boardFrameHighlight: string;
  troughFill: string;
  troughShadow: string;
  gridDotColor: string;
  arrowPalette: readonly string[];
  glassBg: string;
  glassBorder: string;
  slotFill: string;
  slotBorder: string;
  tileFill: string;
  tileFillHover: string;
  tileBorder: string;
  tileShadow: string;
  primary: string;
  accent: string;
  error: string;
  mutedText: string;
  reverseHintSubtle: string;
  surface: string;
  surfaceBorder: string;
  text: string;
  buttonBg: string;
  buttonText: string;
}

export const BOARD_THEMES: BoardTheme[] = [
  {
    id: 'neon_slate',
    name: 'Dark Neon Slate',
    unlockStars: 0,
    isDark: true,
    bg: '#12161f',
    bgTintAlpha: 0.15,
    bgTintColor: '#12161f',
    boardFrame: '#171d29',
    boardPlateFill: '#181f2c',
    boardFrameBorder: '#252c3b',
    boardFrameHighlight: 'rgba(148, 163, 184, 0.14)',
    troughFill: '#0e131c',
    troughShadow: 'rgba(0, 0, 0, 0.58)',
    gridDotColor: 'rgba(148, 163, 184, 0.14)',
    arrowPalette: ['#38BDF8', '#F87171', '#FACC15', '#F8FAFC', '#34D399'],
    glassBg: 'rgba(24, 30, 44, 0.78)',
    glassBorder: 'rgba(255, 255, 255, 0.12)',
    slotFill: '#111622',
    slotBorder: '#252c3b',
    tileFill: 'rgba(30, 38, 56, 0.84)',
    tileFillHover: 'rgba(42, 53, 76, 0.92)',
    tileBorder: 'rgba(255, 255, 255, 0.12)',
    tileShadow: 'rgba(0, 0, 0, 0.48)',
    primary: '#38BDF8',
    accent: '#FACC15',
    error: '#EF4444',
    mutedText: '#94A3B8',
    reverseHintSubtle: 'rgba(248, 250, 252, 0.62)',
    surface: 'rgba(24, 30, 44, 0.9)',
    surfaceBorder: 'rgba(255, 255, 255, 0.12)',
    text: '#F8FAFC',
    buttonBg: '#38BDF8',
    buttonText: '#0B1120',
  },
  {
    id: 'midnight_cyan',
    name: 'Abyssal Cyan',
    unlockStars: 12,
    isDark: true,
    bg: '#0c151c',
    bgTintAlpha: 0.4,
    bgTintColor: '#09141d',
    boardFrame: '#101d28',
    boardPlateFill: '#11202c',
    boardFrameBorder: '#1f3647',
    boardFrameHighlight: 'rgba(56, 189, 248, 0.16)',
    troughFill: '#081017',
    troughShadow: 'rgba(0, 0, 0, 0.64)',
    gridDotColor: 'rgba(56, 189, 248, 0.15)',
    arrowPalette: ['#22D3EE', '#FB7185', '#FDE047', '#E2E8F0', '#34D399'],
    glassBg: 'rgba(14, 28, 39, 0.8)',
    glassBorder: 'rgba(56, 189, 248, 0.2)',
    slotFill: '#0a141d',
    slotBorder: '#1f3647',
    tileFill: 'rgba(19, 36, 50, 0.86)',
    tileFillHover: 'rgba(26, 48, 66, 0.94)',
    tileBorder: 'rgba(56, 189, 248, 0.18)',
    tileShadow: 'rgba(0, 0, 0, 0.52)',
    primary: '#22D3EE',
    accent: '#FDE047',
    error: '#FB7185',
    mutedText: '#8CB4C9',
    reverseHintSubtle: 'rgba(226, 232, 240, 0.62)',
    surface: 'rgba(14, 28, 39, 0.92)',
    surfaceBorder: 'rgba(56, 189, 248, 0.2)',
    text: '#F0F9FF',
    buttonBg: '#22D3EE',
    buttonText: '#082032',
  },
  {
    id: 'carbon_ember',
    name: 'Carbon Ember',
    unlockStars: 30,
    isDark: true,
    bg: '#16141a',
    bgTintAlpha: 0.45,
    bgTintColor: '#1a1216',
    boardFrame: '#1f1b24',
    boardPlateFill: '#211c26',
    boardFrameBorder: '#352d3c',
    boardFrameHighlight: 'rgba(248, 113, 113, 0.14)',
    troughFill: '#120f15',
    troughShadow: 'rgba(0, 0, 0, 0.65)',
    gridDotColor: 'rgba(251, 146, 60, 0.14)',
    arrowPalette: ['#FB923C', '#F87171', '#FACC15', '#F8FAFC', '#34D399'],
    glassBg: 'rgba(30, 24, 34, 0.82)',
    glassBorder: 'rgba(255, 255, 255, 0.12)',
    slotFill: '#151218',
    slotBorder: '#352d3c',
    tileFill: 'rgba(39, 32, 46, 0.86)',
    tileFillHover: 'rgba(52, 42, 60, 0.94)',
    tileBorder: 'rgba(255, 255, 255, 0.14)',
    tileShadow: 'rgba(0, 0, 0, 0.56)',
    primary: '#FB923C',
    accent: '#FACC15',
    error: '#EF4444',
    mutedText: '#B6A8BA',
    reverseHintSubtle: 'rgba(248, 250, 252, 0.62)',
    surface: 'rgba(30, 24, 34, 0.92)',
    surfaceBorder: 'rgba(255, 255, 255, 0.12)',
    text: '#FFF7ED',
    buttonBg: '#FB923C',
    buttonText: '#1A0F0B',
  },
  {
    id: 'obsidian_gold',
    name: 'Obsidian Gold',
    unlockStars: 60,
    isDark: true,
    bg: '#111318',
    bgTintAlpha: 0.48,
    bgTintColor: '#12110d',
    boardFrame: '#191b22',
    boardPlateFill: '#1a1d24',
    boardFrameBorder: '#3b3527',
    boardFrameHighlight: 'rgba(250, 204, 21, 0.18)',
    troughFill: '#0c0d11',
    troughShadow: 'rgba(0, 0, 0, 0.7)',
    gridDotColor: 'rgba(250, 204, 21, 0.16)',
    arrowPalette: ['#FACC15', '#38BDF8', '#F87171', '#F8FAFC', '#34D399'],
    glassBg: 'rgba(23, 25, 33, 0.84)',
    glassBorder: 'rgba(250, 204, 21, 0.22)',
    slotFill: '#101218',
    slotBorder: '#3b3527',
    tileFill: 'rgba(30, 32, 42, 0.88)',
    tileFillHover: 'rgba(42, 44, 56, 0.95)',
    tileBorder: 'rgba(250, 204, 21, 0.2)',
    tileShadow: 'rgba(0, 0, 0, 0.6)',
    primary: '#FACC15',
    accent: '#FACC15',
    error: '#F87171',
    mutedText: '#B7B09D',
    reverseHintSubtle: 'rgba(248, 250, 252, 0.64)',
    surface: 'rgba(23, 25, 33, 0.94)',
    surfaceBorder: 'rgba(250, 204, 21, 0.22)',
    text: '#FEFCE8',
    buttonBg: '#FACC15',
    buttonText: '#111318',
  },
];

export function sanitizeThemeId(raw: unknown): ThemeId {
  if (raw === 'neon_slate') return 'neon_slate';
  if (raw === 'midnight_cyan') return 'midnight_cyan';
  if (raw === 'carbon_ember') return 'carbon_ember';
  if (raw === 'obsidian_gold' || raw === 'midnight') return 'obsidian_gold';
  return 'neon_slate';
}

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'first_clear',
    title: 'First Escape',
    description: 'Untangle and clear your first Arrow Chaos maze.',
  },
  {
    id: 'perfect_start',
    title: 'Sharp Eye',
    description: 'Earn 3 stars on any level with 0 mistakes and 0 hints.',
  },
  {
    id: 'ten_cleared',
    title: 'Tangle Intro Clear',
    description: 'Clear 10 campaign mazes.',
  },
  {
    id: 'flawless_10',
    title: 'Flawless 10',
    description: 'Earn 3 stars on 10 different levels.',
  },
  {
    id: 'chain_unlocker',
    title: 'Chain Unlocker',
    description: 'Free 4 or more blocked arrows with a single key exit.',
  },
  {
    id: 'zero_mistake_marathon',
    title: 'Zero-Mistake Marathon',
    description: 'Clear a dense maze of 25+ arrows with 0 mistakes.',
  },
  {
    id: 'untangler_25',
    title: 'Untangler 25',
    description: 'Clear 25 campaign mazes.',
  },
  {
    id: 'deep_thinker_50',
    title: 'Deep Thinker 50',
    description: 'Clear 50 campaign mazes.',
  },
  {
    id: 'knot_breaker_75',
    title: 'Knot Breaker 75',
    description: 'Clear 75 campaign mazes.',
  },
  {
    id: 'labyrinth_100',
    title: 'Labyrinth Master 100',
    description: 'Clear 100 campaign mazes.',
  },
  {
    id: 'quarter_master',
    title: 'Quarter Millennium',
    description: 'Clear 250 campaign mazes.',
  },
  {
    id: 'halfway_legend',
    title: 'Halfway Legend',
    description: 'Clear 500 escalating mazes.',
  },
  {
    id: 'daily_devotee',
    title: 'Daily Ritual',
    description: 'Complete a tough date-seeded Daily Challenge maze.',
  },
  {
    id: 'streak_3',
    title: 'Three-Day Focus',
    description: 'Maintain a 3-day Daily Challenge streak.',
  },
  {
    id: 'stars_150',
    title: 'Neon Curator',
    description: 'Earn 150 total stars across campaign mazes.',
  },
  {
    id: 'grandmaster',
    title: 'Grandmaster 1000',
    description: 'Clear all 1,000 dense Arrow Chaos mazes.',
  },
];

export const ASSETS_MANIFEST: Record<string, string> = {
  bg_ivory_minimal: 'assets/images/bg_ivory_minimal.png',
  maze_board_surface: 'assets/images/maze_board_surface.png',
  arrow_head_master: 'assets/images/arrow_head_master.png',
  arrow_tail_cap: 'assets/images/arrow_tail_cap.png',
  brand_emblem: 'assets/images/brand_emblem.png',
  achievement_seal: 'assets/images/achievement_seal.png',
  ui_star_gold: 'assets/images/ui_star_gold.png',
  ui_hint_spark_idle: 'assets/images/ui_hint_spark_idle.png',
  ui_hint_spark_other: 'assets/images/ui_hint_spark_other.png',
};

export const BACKGROUND_MUSIC_URL = 'assets/audio/bgm_minimal_ambient.mp3';

export const STORAGE_KEY = 'arrow_chaos_save_v1';
