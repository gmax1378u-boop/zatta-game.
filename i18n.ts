import {LevelBand} from './levels';
import {ThemeId} from './constants';

export type Lang = 'ar' | 'en';

export const LANG_STORAGE_KEY = 'arrow_chaos_lang_v1';

export function loadSavedLang(): Lang {
  if (typeof window === 'undefined') return 'ar';
  try {
    const raw = window.localStorage.getItem(LANG_STORAGE_KEY);
    if (raw === 'ar' || raw === 'en') return raw;
  } catch {
    // Ignore storage access errors
  }
  return 'ar';
}

export function saveLang(lang: Lang): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LANG_STORAGE_KEY, lang);
  } catch {
    // Ignore storage quota errors
  }
}

export function formatNumber(value: number, lang: Lang): string {
  try {
    return new Intl.NumberFormat(lang === 'ar' ? 'ar' : 'en').format(value);
  } catch {
    return String(value);
  }
}

export function formatTimerLocale(totalSec: number, lang: Lang): string {
  const s = Math.max(0, Math.floor(totalSec));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  const mm = String(mins).padStart(2, '0');
  const ss = String(secs).padStart(2, '0');
  if (lang === 'ar') {
    const digits = new Intl.NumberFormat('ar', {useGrouping: false});
    const mStr = mins < 10 ? digits.format(0) + digits.format(mins) : digits.format(mins);
    const sStr = secs < 10 ? digits.format(0) + digits.format(secs) : digits.format(secs);
    return `${mStr}:${sStr}`;
  }
  return `${mm}:${ss}`;
}

export interface TranslationDict {
  appTitle: string;
  tagline: string;
  play: string;
  continueLevel: (level: string) => string;
  starsLabel: string;
  clearedLabel: string;
  hintsLabel: string;
  streakLabel: string;
  dailyPuzzle: string;
  dailyDone: string;
  levelsBtn: (total: string) => string;
  badgesBtn: string;
  themesBtn: string;
  settingsBtn: string;
  rulesBtn: string;
  levelShort: (lvl: string) => string;
  dailyShort: string;
  movesShort: string;
  missShort: string;
  menuBtn: string;
  hintBtn: (count: string) => string;
  undoBtn: string;
  restartBtn: string;
  remainingTooltip: string;
  movesTooltip: string;
  zoomOut: string;
  zoomIn: string;
  resetZoom: string;
  gameMenuTitle: string;
  resumeBtn: string;
  tryLevelAgain: string;
  quitToMenu: string;
  sfxLabel: (on: boolean) => string;
  musicLabel: (on: boolean) => string;
  assistLabel: (on: boolean) => string;
  howToPlay: string;
  // Level complete / Victory / Out of Moves
  dailyChallengeComplete: string;
  levelClearedHeader: (lvl: string) => string;
  flawlessTitle: string;
  wellReasonedTitle: string;
  mazeClearedTitle: string;
  timeStat: string;
  bestTimeStat: string;
  newBestBadge: string;
  arrowsStat: string;
  movesLeftStat: string;
  mistakesStat: string;
  nextLevelBtn: string;
  doneBtn: string;
  replayBtn: string;
  homeBtn: string;
  allMazesCleared: (total: string) => string;
  grandmasterTitle: (total: string) => string;
  victorySummary: (score: string, stars: string, maxStars: string) => string;
  playAgainBtn: string;
  outOfMovesTitle: string;
  outOfMovesDesc: string;
  restartLevelBtn: string;
  // Level Select
  selectMazeTitle: string;
  clearedAndStars: (cleared: string, total: string, stars: string, maxStars: string) => string;
  jumpPlaceholder: string;
  goBtn: string;
  jumpToCurrent: (lvl: string) => string;
  jumpInvalidToast: (max: string) => string;
  jumpLockedToast: (unlocked: string) => string;
  backBtn: string;
  closeBtn: string;
  // Achievements
  achievementsTitle: string;
  unlockedCount: (done: string, total: string, streak: string) => string;
  // Themes
  themesTitle: string;
  themesSubtitle: (stars: string, maxStars: string) => string;
  activeLabel: string;
  tapToApply: string;
  requiresStars: (count: string) => string;
  themeNames: Record<ThemeId, string>;
  // Settings
  settingsTitle: string;
  languageLabel: string;
  arabicOption: string;
  englishOption: string;
  glowLabel: (strong: boolean) => string;
  motionLabel: (reduced: boolean) => string;
  highContrastLabel: (on: boolean) => string;
  saveStatusLabel: string;
  saveStatusOk: string;
  saveStatusFallback: string;
  resetProgressBtn: string;
  resetConfirmTitle: string;
  resetConfirmBody: string;
  resetConfirmYes: string;
  resetConfirmCancel: string;
  solverGuarantee: string;
  solverVerified: (passed: string, total: string) => string;
  // How to play
  rule1Title: string;
  rule1Body: string;
  rule2Title: string;
  rule2Body: string;
  rule3Title: string;
  rule3Body: string;
  controlsHintTitle: string;
  controlsHintBody: string;
  // Canvas hint labels
  canvasClearExit: string;
  canvasKeyMove: (n: string) => string;
  canvasFreePath: string;
  // Teaching tips
  tipLevel1: string;
  tipLevel2: string;
  tipLevel11: string;
  tipDaily: string;
  // Toasts
  noHintsToast: string;
  bonusHintsMilestone: (count: string) => string;
  bonusHintsDaily: (count: string) => string;
  bonusHintsDailyStreak: (count: string, streak: string) => string;
  unlockedAchToast: (title: string) => string;
  storageErrorToast: string;
  progressRestoredToast: string;
  progressResetToast: string;
  levelTileBestTooltip: (lvl: string, best: string) => string;
  // Bands
  bandNames: Record<LevelBand, string>;
  // Achievements map
  achText: Record<string, {title: string; description: string}>;
}

export const TRANSLATIONS: Record<Lang, TranslationDict> = {
  ar: {
    appTitle: 'فوضى الأسهم',
    tagline: 'فُكّ تشابك المتاهة.',
    play: 'العب',
    continueLevel: (level) => `متابعة · المرحلة ${level}`,
    starsLabel: 'النجوم',
    clearedLabel: 'المكتملة',
    hintsLabel: 'تلميحات',
    streakLabel: 'السلسلة',
    dailyPuzzle: 'التحدي اليومي',
    dailyDone: 'أُنجز اليومي',
    levelsBtn: (total) => `المراحل (${total})`,
    badgesBtn: 'الإنجازات',
    themesBtn: 'السمات',
    settingsBtn: 'الإعدادات',
    rulesBtn: 'القواعد',
    levelShort: (lvl) => `مرحلة ${lvl}`,
    dailyShort: 'يومي',
    movesShort: 'حركات',
    missShort: 'خطأ',
    menuBtn: 'القائمة',
    hintBtn: (count) => `تلميح (${count})`,
    undoBtn: 'تراجع',
    restartBtn: 'إعادة',
    remainingTooltip: 'الأسهم المتبقية / الإجمالي',
    movesTooltip: 'الحركات المتبقية / الحد الأقصى',
    zoomOut: 'تصغير',
    zoomIn: 'تكبير',
    resetZoom: 'إعادة التكبير',
    gameMenuTitle: 'قائمة اللعب',
    resumeBtn: 'استئناف',
    tryLevelAgain: 'إعادة المرحلة',
    quitToMenu: 'العودة للرئيسية',
    sfxLabel: (on) => `المؤثرات: ${on ? 'تشغيل' : 'إيقاف'}`,
    musicLabel: (on) => `الموسيقى: ${on ? 'تشغيل' : 'إيقاف'}`,
    assistLabel: (on) => `المساعدة: ${on ? 'تشغيل' : 'إيقاف'}`,
    howToPlay: 'طريقة اللعب',
    dailyChallengeComplete: 'اكتمل التحدي اليومي',
    levelClearedHeader: (lvl) => `تم إنهاء المرحلة ${lvl}`,
    flawlessTitle: 'أداء مثالي',
    wellReasonedTitle: 'حل ذكي',
    mazeClearedTitle: 'انتهت المتاهة',
    timeStat: 'الوقت',
    bestTimeStat: 'أفضل وقت',
    newBestBadge: 'أفضل وقت جديد!',
    arrowsStat: 'الأسهم',
    movesLeftStat: 'الحركات المتبقية',
    mistakesStat: 'الأخطاء',
    nextLevelBtn: 'المرحلة التالية',
    doneBtn: 'تم',
    replayBtn: 'إعادة',
    homeBtn: 'الرئيسية',
    allMazesCleared: (total) => `أنهيت جميع المتاهات (${total})`,
    grandmasterTitle: (total) => `سيد المتاهات ${total}`,
    victorySummary: (score, stars, maxStars) =>
      `النقاط: ${score} · النجوم: ${stars} / ${maxStars}`,
    playAgainBtn: 'العب مجدداً',
    outOfMovesTitle: 'انتهت الحركات',
    outOfMovesDesc: 'استنفدت جميع الحركات المتاحة لهذه المتاهة. جرّب إعادة المرحلة أو التراجع.',
    restartLevelBtn: 'إعادة المرحلة',
    selectMazeTitle: 'اختر المرحلة',
    clearedAndStars: (cleared, total, stars, maxStars) =>
      `المكتملة: ${cleared} / ${total} · النجوم: ${stars} / ${maxStars}`,
    jumpPlaceholder: 'رقم المرحلة',
    goBtn: 'انتقال',
    jumpToCurrent: (lvl) => `الحالية (${lvl})`,
    jumpInvalidToast: (max) => `أدخل رقماً بين ١ و ${max}`,
    jumpLockedToast: (unlocked) => `افتح المراحل السابقة أولاً (المفتوح حتى ${unlocked})`,
    backBtn: 'رجوع',
    closeBtn: 'إغلاق',
    achievementsTitle: 'الإنجازات',
    unlockedCount: (done, total, streak) =>
      `المفتوحة: ${done} / ${total} · السلسلة: ${streak} يوم`,
    themesTitle: 'سمات اللوحة',
    themesSubtitle: (stars, maxStars) =>
      `افتح سمات داكنة بالنجوم المكتسبة (${stars} / ${maxStars})`,
    activeLabel: 'نشطة',
    tapToApply: 'اضغط للتطبيق',
    requiresStars: (count) => `يتطلب ${count} نجمة`,
    themeNames: {
      neon_slate: 'الأردواز النيون',
      midnight_cyan: 'سماوي الأعماق',
      carbon_ember: 'جمر الكربون',
      obsidian_gold: 'أوبسيديان ذهبي',
    },
    settingsTitle: 'الإعدادات',
    languageLabel: 'اللغة',
    arabicOption: 'العربية',
    englishOption: 'English',
    glowLabel: (strong) => `التوهج: ${strong ? 'قوي' : 'خفيف'}`,
    motionLabel: (reduced) => `الحركة: ${reduced ? 'مخففة' : 'كاملة'}`,
    highContrastLabel: (on) => `التباين: ${on ? 'عالي' : 'عادي'}`,
    saveStatusLabel: 'حالة الحفظ',
    saveStatusOk: 'حفظ تلقائي نشط',
    saveStatusFallback: 'حفظ مؤقت بالذاكرة',
    resetProgressBtn: 'إعادة تعيين التقدم',
    resetConfirmTitle: 'تأكيد إعادة تعيين التقدم',
    resetConfirmBody:
      'سيتم مسح جميع المراحل المكتملة والنجوم وأفضل الأوقات والإنجازات والتلميحات الإضافية نهائياً. هل أنت متأكد من المتابعة؟',
    resetConfirmYes: 'نعم، إعادة التعيين',
    resetConfirmCancel: 'إلغاء',
    solverGuarantee: 'ضمان الحل',
    solverVerified: (passed, total) => `تم التحقق ${passed}/${total}`,
    rule1Title: '١. أسهم صادقة فقط',
    rule1Body:
      'لا توجد خدع أو أسهم مقلوبة! كل سهم ينزلق تماماً بالاتجاه الذي يشير إليه رأسه المضيء. النقطة الصغيرة تحدد ذيل السهم.',
    rule2Title: '٢. فكّ المتاهة من الخارج للداخل',
    rule2Body:
      'اضغط على أي مكان من مسار السهم لفحص خط خروجه. إذا كان المسار أمام الرأس فارغاً حتى الحافة ينزلق السهم كله خارجاً ويفتح الطريق لغيره.',
    rule3Title: '٣. تلميحات وحركات معدودة',
    rule3Body:
      'لكل مرحلة عدد محدد من الحركات، والتراجع يعيد حركة واحدة. أكمل ١٠ مراحل أو التحدي اليومي وسلسلته لكسب تلميحات إضافية.',
    controlsHintTitle: 'التحكم:',
    controlsHintBody:
      'اضغط على أي سهم. في اللوحات الكبيرة استخدم القرص أو العجلة أو (+ −) للتكبير والسحب للتحريك. اختصارات: H تلميح، U تراجع، R إعادة، Esc قائمة.',
    canvasClearExit: 'مسار مفتوح',
    canvasKeyMove: (n) => `مفتاح +${n}`,
    canvasFreePath: 'مسار حر',
    tipLevel1: 'كل الأسهم صادقة! اضغط أي سهم مساره الأمامي مفتوح حتى الحافة.',
    tipLevel2: 'أخرج الأسهم الطرفية أولاً لتفتح الطريق أمام الأسهم الداخلية.',
    tipLevel11: 'بدأت المتاهات الكثيفة — استخدم التكبير (+ / − أو القرص) لتتبع الانحناءات بدقة.',
    tipDaily: 'متاهة يومية كثيفة — أسهم صادقة فقط. فُكّ كل المسارات!',
    noHintsToast: 'أكمل ١٠ مراحل أو التحدي اليومي لكسب تلميحات',
    bonusHintsMilestone: (count) => `إنجاز ١٠ مراحل! +${count} تلميح`,
    bonusHintsDaily: (count) => `اكتمل اليومي! +${count} تلميح`,
    bonusHintsDailyStreak: (count, streak) =>
      `سلسلة ${streak} أيام! +${count} تلميحات`,
    unlockedAchToast: (title) => `تم فتح الإنجاز: ${title}`,
    storageErrorToast: 'تعذّر الحفظ الدائم — قد يكون التخزين محظوراً أو ممتلئاً',
    progressRestoredToast: 'تمت استعادة تقدمك المحفوظ',
    progressResetToast: 'تمت إعادة تعيين التقدم بنجاح',
    levelTileBestTooltip: (lvl, best) => `المرحلة ${lvl} · أفضل وقت: ${best}`,
    bandNames: {
      'Tangle Intro': 'بداية التشابك',
      'Dense Weave': 'النسيج الكثيف',
      'Deep Labyrinth': 'المتاهة العميقة',
      'Expert Knot': 'عقدة الخبراء',
      'Master Conduit': 'مسالك الأساتذة',
      'Grandmaster Marathon': 'ماراثون الأساطير',
      Daily: 'التحدي اليومي',
    },
    achText: {
      first_clear: {
        title: 'أول خروج',
        description: 'فُكّ تشابك أول متاهة في فوضى الأسهم وأنهِها.',
      },
      perfect_start: {
        title: 'عين حادة',
        description: 'احصل على ٣ نجوم في أي مرحلة دون أخطاء أو تلميحات.',
      },
      ten_cleared: {
        title: 'بداية واعدة',
        description: 'أنهِ ١٠ مراحل في الحملة.',
      },
      flawless_10: {
        title: 'عشرة مثالية',
        description: 'احصل على ٣ نجوم في ١٠ مراحل مختلفة.',
      },
      chain_unlocker: {
        title: 'فاتح السلاسل',
        description: 'حرّر ٤ أسهم محاصرة أو أكثر بخروج سهم واحد.',
      },
      zero_mistake_marathon: {
        title: 'تركيز بلا أخطاء',
        description: 'أنهِ متاهة كثيفة تضم ٢٥ سهماً أو أكثر دون أي خطأ.',
      },
      untangler_25: {
        title: 'فكّاك ٢٥',
        description: 'أنهِ ٢٥ مرحلة في الحملة.',
      },
      deep_thinker_50: {
        title: 'مفكر عميق ٥٠',
        description: 'أنهِ ٥٠ مرحلة في الحملة.',
      },
      knot_breaker_75: {
        title: 'كاسر العقد ٧٥',
        description: 'أنهِ ٧٥ مرحلة في الحملة.',
      },
      labyrinth_100: {
        title: 'سيد المتاهات ١٠٠',
        description: 'أنهِ ١٠٠ مرحلة في الحملة.',
      },
      quarter_master: {
        title: 'ربع الألفية',
        description: 'أنهِ ٢٥٠ مرحلة من تحديات المتاهة.',
      },
      halfway_legend: {
        title: 'نصف الألفية',
        description: 'أنهِ ٥٠٠ مرحلة متصاعدة الصعوبة.',
      },
      daily_devotee: {
        title: 'عادة يومية',
        description: 'أنهِ متاهة التحدي اليومي المولّدة بتاريخ اليوم.',
      },
      streak_3: {
        title: 'ثبات لثلاثة أيام',
        description: 'حافظ على سلسلة التحدي اليومي لمدة ٣ أيام متتالية.',
      },
      stars_150: {
        title: 'جامع النيون',
        description: 'اجمع ١٥٠ نجمة إجمالية عبر مراحل الحملة.',
      },
      grandmaster: {
        title: 'أسطورة الألف',
        description: 'أنهِ جميع المراحل الـ ١٠٠٠ في فوضى الأسهم.',
      },
    },
  },
  en: {
    appTitle: 'Arrow Chaos',
    tagline: 'Untangle the maze.',
    play: 'PLAY',
    continueLevel: (level) => `CONTINUE · LVL ${level}`,
    starsLabel: 'Stars',
    clearedLabel: 'Cleared',
    hintsLabel: 'Hints',
    streakLabel: 'Streak',
    dailyPuzzle: 'Daily Puzzle',
    dailyDone: 'Daily Done',
    levelsBtn: (total) => `Levels (${total})`,
    badgesBtn: 'Badges',
    themesBtn: 'Themes',
    settingsBtn: 'Settings',
    rulesBtn: 'Rules',
    levelShort: (lvl) => `LVL ${lvl}`,
    dailyShort: 'DAILY',
    movesShort: 'moves',
    missShort: 'miss',
    menuBtn: 'Menu',
    hintBtn: (count) => `HINT (${count})`,
    undoBtn: 'UNDO',
    restartBtn: 'Restart',
    remainingTooltip: 'Remaining arrows / total arrows',
    movesTooltip: 'Moves remaining / move limit',
    zoomOut: 'Zoom out',
    zoomIn: 'Zoom in',
    resetZoom: 'Reset zoom',
    gameMenuTitle: 'Game Menu',
    resumeBtn: 'Resume',
    tryLevelAgain: 'Try Level Again',
    quitToMenu: 'Quit to Menu',
    sfxLabel: (on) => `SFX: ${on ? 'On' : 'Off'}`,
    musicLabel: (on) => `Music: ${on ? 'On' : 'Off'}`,
    assistLabel: (on) => `Assist: ${on ? 'On' : 'Off'}`,
    howToPlay: 'How to Play',
    dailyChallengeComplete: 'Daily Challenge Complete',
    levelClearedHeader: (lvl) => `Level ${lvl} Cleared`,
    flawlessTitle: 'Flawless',
    wellReasonedTitle: 'Well Reasoned',
    mazeClearedTitle: 'Maze Cleared',
    timeStat: 'Time',
    bestTimeStat: 'Best Time',
    newBestBadge: 'New Best!',
    arrowsStat: 'Arrows',
    movesLeftStat: 'Moves Left',
    mistakesStat: 'Mistakes',
    nextLevelBtn: 'Next Level',
    doneBtn: 'Done',
    replayBtn: 'Replay',
    homeBtn: 'Home',
    allMazesCleared: (total) => `All ${total} Mazes Cleared`,
    grandmasterTitle: (total) => `Grandmaster ${total}`,
    victorySummary: (score, stars, maxStars) =>
      `Score: ${score} · Stars: ${stars} / ${maxStars}`,
    playAgainBtn: 'Play Again',
    outOfMovesTitle: 'Out of Moves',
    outOfMovesDesc: 'You used all moves for this maze. Restart the level or undo your last exit.',
    restartLevelBtn: 'Restart Level',
    selectMazeTitle: 'Select Maze',
    clearedAndStars: (cleared, total, stars, maxStars) =>
      `Cleared: ${cleared} / ${total} · Stars: ${stars} / ${maxStars}`,
    jumpPlaceholder: 'Level #',
    goBtn: 'Go',
    jumpToCurrent: (lvl) => `Current (${lvl})`,
    jumpInvalidToast: (max) => `Enter a level between 1 and ${max}`,
    jumpLockedToast: (unlocked) => `Clear earlier levels first (unlocked to ${unlocked})`,
    backBtn: 'Back',
    closeBtn: 'Close',
    achievementsTitle: 'Achievements',
    unlockedCount: (done, total, streak) =>
      `${done} / ${total} Unlocked · Streak: ${streak}d`,
    themesTitle: 'Board Themes',
    themesSubtitle: (stars, maxStars) =>
      `Unlock dark palettes with earned Stars (${stars} / ${maxStars})`,
    activeLabel: 'Active',
    tapToApply: 'Tap to apply',
    requiresStars: (count) => `Requires ${count} Stars`,
    themeNames: {
      neon_slate: 'Dark Neon Slate',
      midnight_cyan: 'Abyssal Cyan',
      carbon_ember: 'Carbon Ember',
      obsidian_gold: 'Obsidian Gold',
    },
    settingsTitle: 'Settings',
    languageLabel: 'Language',
    arabicOption: 'العربية',
    englishOption: 'English',
    glowLabel: (strong) => `Glow: ${strong ? 'Strong' : 'Subtle'}`,
    motionLabel: (reduced) => `Motion: ${reduced ? 'Reduced' : 'Full'}`,
    highContrastLabel: (on) => `Contrast: ${on ? 'High' : 'Normal'}`,
    saveStatusLabel: 'Save Status',
    saveStatusOk: 'Auto-Save Active',
    saveStatusFallback: 'Memory-Only Fallback',
    resetProgressBtn: 'Reset Progress',
    resetConfirmTitle: 'Reset All Progress?',
    resetConfirmBody:
      'This will permanently clear all completed levels, stars, best times, achievements, and bonus hints. Are you sure you want to continue?',
    resetConfirmYes: 'Yes, Reset',
    resetConfirmCancel: 'Cancel',
    solverGuarantee: 'Solver Guarantee',
    solverVerified: (passed, total) => `${passed}/${total} Verified`,
    rule1Title: '1. Honest Arrows Only',
    rule1Body:
      'No tricks or hidden inversions! Every arrow exits straight in the exact direction its glowing arrowhead points. Its neat dot marks the tail.',
    rule2Title: '2. Peel From The Outside In',
    rule2Body:
      'Tap anywhere along a neon ribbon to trace and slide it. If the line ahead of its tip is empty to the edge, the whole bent path glides clear—freeing trapped arrows.',
    rule3Title: '3. Counted Moves & Hints',
    rule3Body:
      'Every level has a fair move limit; Undo refunds 1 move. Clear 10 levels or Daily Challenges and streaks to earn bonus hints.',
    controlsHintTitle: 'Controls:',
    controlsHintBody:
      'Tap/click any arrow path. On large mazes, use pinch / wheel / + − to zoom and drag to pan. Shortcuts: H Hint, U Undo, R Restart, Esc Menu.',
    canvasClearExit: 'CLEAR EXIT',
    canvasKeyMove: (n) => `KEY +${n}`,
    canvasFreePath: 'FREE PATH',
    tipLevel1: 'Every arrow is honest! Tap any arrow with an open ray ahead of its tip.',
    tipLevel2: 'Slide outer arrows clear first to unlock the tangled core.',
    tipLevel11: 'Dense Weave unlocked — use Zoom (+ / − or pinch) anytime to inspect tight bends.',
    tipDaily: 'Dense daily maze — honest arrows only. Untangle every path!',
    noHintsToast: 'Clear 10 levels or daily puzzles to earn hints',
    bonusHintsMilestone: (count) => `10 Levels Milestone! +${count} Hint`,
    bonusHintsDaily: (count) => `Daily Clear! +${count} Hint`,
    bonusHintsDailyStreak: (count, streak) =>
      `${streak}-Day Streak! +${count} Hints`,
    unlockedAchToast: (title) => `Unlocked: ${title}`,
    storageErrorToast: 'Could not save progress — storage may be blocked or full',
    progressRestoredToast: 'Saved progress restored',
    progressResetToast: 'Progress has been reset',
    levelTileBestTooltip: (lvl, best) => `Level ${lvl} · Best: ${best}`,
    bandNames: {
      'Tangle Intro': 'Tangle Intro',
      'Dense Weave': 'Dense Weave',
      'Deep Labyrinth': 'Deep Labyrinth',
      'Expert Knot': 'Expert Knot',
      'Master Conduit': 'Master Conduit',
      'Grandmaster Marathon': 'Grandmaster Marathon',
      Daily: 'Daily Challenge',
    },
    achText: {
      first_clear: {
        title: 'First Escape',
        description: 'Untangle and clear your first Arrow Chaos maze.',
      },
      perfect_start: {
        title: 'Sharp Eye',
        description: 'Earn 3 stars on any level with 0 mistakes and 0 hints.',
      },
      ten_cleared: {
        title: 'Tangle Intro Clear',
        description: 'Clear 10 campaign mazes.',
      },
      flawless_10: {
        title: 'Flawless 10',
        description: 'Earn 3 stars on 10 different levels.',
      },
      chain_unlocker: {
        title: 'Chain Unlocker',
        description: 'Free 4 or more blocked arrows with a single key exit.',
      },
      zero_mistake_marathon: {
        title: 'Zero-Mistake Marathon',
        description: 'Clear a dense maze of 25+ arrows with 0 mistakes.',
      },
      untangler_25: {
        title: 'Untangler 25',
        description: 'Clear 25 campaign mazes.',
      },
      deep_thinker_50: {
        title: 'Deep Thinker 50',
        description: 'Clear 50 campaign mazes.',
      },
      knot_breaker_75: {
        title: 'Knot Breaker 75',
        description: 'Clear 75 campaign mazes.',
      },
      labyrinth_100: {
        title: 'Labyrinth Master 100',
        description: 'Clear 100 campaign mazes.',
      },
      quarter_master: {
        title: 'Quarter Millennium',
        description: 'Clear 250 campaign mazes.',
      },
      halfway_legend: {
        title: 'Halfway Legend',
        description: 'Clear 500 escalating mazes.',
      },
      daily_devotee: {
        title: 'Daily Ritual',
        description: 'Complete a tough date-seeded Daily Challenge maze.',
      },
      streak_3: {
        title: 'Three-Day Focus',
        description: 'Maintain a 3-day Daily Challenge streak.',
      },
      stars_150: {
        title: 'Neon Curator',
        description: 'Earn 150 total stars across campaign mazes.',
      },
      grandmaster: {
        title: 'Grandmaster 1000',
        description: 'Clear all 1,000 dense Arrow Chaos mazes.',
      },
    },
  },
};
