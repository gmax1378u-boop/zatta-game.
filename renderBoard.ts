import {BoardTheme, SANS_FONT} from './constants';
import {
  ArrowData,
  DIR_DELTAS,
  DIR_TO_RAD,
  Direction,
  getExitInfo,
  GridCell,
} from './levels';
import {SpriteAnimationState, SpriteRenderer} from './SpriteRenderer';

export interface ActiveExitAnim {
  arrow: ArrowData;
  orderedCells: GridCell[];
  effectiveDir: Direction;
  elapsed: number;
  duration: number;
  totalExitDistPx: number;
}

export interface ActiveRecoilAnim {
  arrowId: string;
  blockerId: string | null;
  blockerCell: GridCell | null;
  orderedCells: GridCell[];
  effectiveDir: Direction;
  contactDistPx: number;
  elapsed: number;
  duration: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  life: number;
  maxLife: number;
  color: string;
  rot: number;
  vrot: number;
  kind: 'dash' | 'diamond' | 'ring';
}

export interface BoardMetrics {
  boardX: number;
  boardY: number;
  boardW: number;
  boardH: number;
  rows: number;
  cols: number;
  cellSize: number;
  pad: number;
  zoom: number;
  panX: number;
  panY: number;
  baseCellSize: number;
}

export interface HintVisualState {
  tier: 0 | 1 | 2 | 3;
  targetId: string | null;
  unlocksCount: number;
  pathCells: GridCell[];
  effectiveDir: Direction | null;
}

export interface RenderBoardContext {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  rows: number;
  cols: number;
  theme: BoardTheme;
  assets: Record<string, HTMLImageElement | null>;
  arrows: ArrowData[];
  removedIds: Set<string>;
  hoverId: string | null;
  pressedId: string | null;
  pressedScale: number;
  keyboardFocusId: string | null;
  clueClarity: boolean;
  assistOn: boolean;
  reducedMotion: boolean;
  timeSec: number;
  zoom: number;
  panX: number;
  panY: number;
  exitAnims: ActiveExitAnim[];
  recoilAnims: ActiveRecoilAnim[];
  particles: Particle[];
  hint: HintVisualState;
  hintSparkRenderer: SpriteRenderer | null;
  hintSparkAnim: SpriteAnimationState;
  hintLabels?: {
    clearExit: string;
    keyMove: (n: number) => string;
    freePath: string;
  };
  getPreviewPath: (arrow: ArrowData) => {
    clear: boolean;
    effectiveDir: Direction;
    pathCells: GridCell[];
  };
}

interface Pt {
  x: number;
  y: number;
}

// Exact source aspect ratios from read_assets_metadata
const ARROW_HEAD_ASPECT = 668 / 551; // ~1.2123 (length / width)
const ARROW_TAIL_ASPECT = 1.0; // 694 / 695

// --- Slim sculpted tactile geometry dimensions helper ---
export interface ArrowGeometry {
  shaftW: number;
  outerRimW: number;
  spineW: number;
  specW: number;
  troughW: number;
  casingW: number;
  cornerR: number;
  headWidth: number;
  headLen: number;
  tipForward: number;
  tailDiameter: number;
  tailR: number;
}

export function getArrowGeometry(cellSize: number): ArrowGeometry {
  // Slim, refined, razor-crisp sculpted beveled enamel shafts (~0.27 * cellSize)
  const shaftW = Math.max(2.2, Math.min(7.5, cellSize * 0.27));
  const rimExtra = Math.max(1.2, cellSize * 0.055);
  const outerRimW = shaftW + rimExtra;
  const spineW = shaftW * 0.4;
  const specW = Math.max(0.6, shaftW * 0.14);
  // Finely machined narrow recessed channels closely hugging each slim arrow
  const troughW = Math.max(3.6, Math.min(11.5, cellSize * 0.43));
  // Sharp tight 90-degree bend radius
  const cornerR = Math.min(cellSize * 0.28, Math.max(1.8, cellSize * 0.24));
  // Compact sharp sculpted PNG arrowhead scaled proportionally to slim shaft
  const headWidth = Math.min(cellSize * 0.68, Math.max(5.8, shaftW * 2.05));
  const headLen = headWidth * ARROW_HEAD_ASPECT;
  // Exact pixel tip distance ahead of tipPt (drawn from -0.58*L to +0.42*L)
  const tipForward = Math.min(cellSize * 0.42, headLen * 0.42);
  // Delicate compact sculpted PNG tail finial keeping 1:1 ratio
  const tailDiameter = shaftW * 1.18;
  return {
    shaftW,
    outerRimW,
    spineW,
    specW,
    troughW,
    casingW: outerRimW,
    cornerR,
    headWidth,
    headLen,
    tipForward,
    tailDiameter,
    tailR: tailDiameter / 2,
  };
}

// --- Color math helpers for matching beveled ribbon shading ---
function parseHexColor(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  if (clean.length === 3) {
    return [
      parseInt(clean[0] + clean[0], 16) || 255,
      parseInt(clean[1] + clean[1], 16) || 255,
      parseInt(clean[2] + clean[2], 16) || 255,
    ];
  }
  const num = parseInt(clean, 16);
  if (!Number.isFinite(num)) return [255, 255, 255];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

const SHADE_CACHE = new Map<string, string>();

function shadeColor(hex: string, factor: number): string {
  const key = `d_${hex}_${factor}`;
  const hit = SHADE_CACHE.get(key);
  if (hit) return hit;
  const [r, g, b] = parseHexColor(hex);
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  const out = `rgb(${clamp(r * factor)}, ${clamp(g * factor)}, ${clamp(b * factor)})`;
  SHADE_CACHE.set(key, out);
  return out;
}

function liftColor(hex: string, amount: number): string {
  const key = `l_${hex}_${amount}`;
  const hit = SHADE_CACHE.get(key);
  if (hit) return hit;
  const [r, g, b] = parseHexColor(hex);
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  const out = `rgb(${clamp(r + (255 - r) * amount)}, ${clamp(g + (255 - g) * amount)}, ${clamp(b + (255 - b) * amount)})`;
  SHADE_CACHE.set(key, out);
  return out;
}

// --- Offscreen Color-Tinted Sculpted PNG Sprite Cache (`arrowSpriteCache`) ---
interface GrayscaleBaseCache {
  imgRef: HTMLImageElement;
  shade: HTMLCanvasElement;
  spec: HTMLCanvasElement;
  w: number;
  h: number;
}

const GRAYSCALE_BASE_CACHE = new Map<string, GrayscaleBaseCache>();
const ARROW_SPRITE_CACHE = new Map<string, HTMLCanvasElement>();

function getGrayscaleBases(
  kind: 'head' | 'tail',
  img: HTMLImageElement,
): GrayscaleBaseCache | null {
  if (typeof document === 'undefined') return null;
  if (!img.complete || img.naturalWidth <= 0 || img.naturalHeight <= 0) {
    return null;
  }

  const existing = GRAYSCALE_BASE_CACHE.get(kind);
  if (existing && existing.imgRef === img) return existing;

  const targetW = kind === 'head' ? 168 : 136;
  const targetH = Math.max(
    1,
    Math.round(targetW * (img.naturalHeight / img.naturalWidth)),
  );

  const shade = document.createElement('canvas');
  shade.width = targetW;
  shade.height = targetH;
  const sctx = shade.getContext('2d');

  const spec = document.createElement('canvas');
  spec.width = targetW;
  spec.height = targetH;
  const hctx = spec.getContext('2d');

  if (!sctx || !hctx) return null;

  sctx.drawImage(img, 0, 0, targetW, targetH);

  // Neutralize source edge chroma (purple/teal fringe) to clean metallic grayscale
  // luminance + extract bright specular ridge mask — wrapped in try/catch for CORS safety!
  try {
    const srcData = sctx.getImageData(0, 0, targetW, targetH);
    const d = srcData.data;
    const specImg = hctx.createImageData(targetW, targetH);
    const sd = specImg.data;

    for (let i = 0; i < d.length; i += 4) {
      const a = d[i + 3];
      if (a === 0) continue;
      const lum = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255;
      // Rich bevel contrast: keep bright enamel faces high (~0.95-1.0) & rims deep charcoal
      const contrasted = Math.max(
        0.1,
        Math.min(1, (lum - 0.5) * 1.18 + 0.55),
      );
      const byteVal = Math.round(contrasted * 255);
      d[i] = byteVal;
      d[i + 1] = byteVal;
      d[i + 2] = byteVal;

      // Specular highlight pass strictly on brightest ridges (no rim washout!)
      if (lum > 0.72) {
        const hi = Math.min(1, (lum - 0.72) / 0.28);
        const hiByte = Math.round(hi * hi * 255);
        sd[i] = hiByte;
        sd[i + 1] = hiByte;
        sd[i + 2] = hiByte;
        sd[i + 3] = a;
      }
    }
    sctx.putImageData(srcData, 0, 0);
    hctx.putImageData(specImg, 0, 0);
  } catch {
    // Fallback if canvas tainted: use CSS filter grayscale safely without pixel reads
    sctx.clearRect(0, 0, targetW, targetH);
    try {
      sctx.filter = 'grayscale(1) contrast(1.08)';
    } catch {}
    sctx.drawImage(img, 0, 0, targetW, targetH);
    try {
      sctx.filter = 'none';
    } catch {}
  }

  const built: GrayscaleBaseCache = {
    imgRef: img,
    shade,
    spec,
    w: targetW,
    h: targetH,
  };
  GRAYSCALE_BASE_CACHE.set(kind, built);
  // Clear derived tinted variants when source image reference updates
  for (const key of Array.from(ARROW_SPRITE_CACHE.keys())) {
    if (key.startsWith(`${kind}_`)) ARROW_SPRITE_CACHE.delete(key);
  }
  return built;
}

/**
 * Produces and caches rich glossy enamel color-tinted variants of
 * `arrow_head_master` and `arrow_tail_cap` preserving sculpted 3D bevels,
 * dark rims, recessed details, and crisp specular ridges!
 */
function getTintedSprite(
  kind: 'head' | 'tail',
  img: HTMLImageElement | null | undefined,
  color: string,
): HTMLCanvasElement | null {
  if (!img || !img.complete || img.naturalWidth <= 0) return null;
  const bases = getGrayscaleBases(kind, img);
  if (!bases) return null;

  const cacheKey = `${kind}_${color}`;
  const cached = ARROW_SPRITE_CACHE.get(cacheKey);
  if (cached) return cached;

  const cv = document.createElement('canvas');
  cv.width = bases.w;
  cv.height = bases.h;
  const octx = cv.getContext('2d');
  if (!octx) return null;

  const isLightWhite =
    color.toLowerCase() === '#f8fafc' || color.toLowerCase() === '#e2e8f0';

  // 1. Solid vivid base hue
  octx.fillStyle = color;
  octx.fillRect(0, 0, bases.w, bases.h);

  // 2. Multiply neutral sculpted luminance (retains dark rims, bevel slopes & grooves!)
  octx.globalCompositeOperation = 'multiply';
  octx.drawImage(bases.shade, 0, 0, bases.w, bases.h);

  // 3. Screen-blend crisp ridge highlights without washing out dark beveled borders
  octx.globalCompositeOperation = 'screen';
  octx.globalAlpha = isLightWhite ? 0.34 : 0.24;
  octx.drawImage(bases.spec, 0, 0, bases.w, bases.h);
  octx.globalAlpha = 1;

  // 4. Mask strictly to the original PNG alpha silhouette
  octx.globalCompositeOperation = 'destination-in';
  octx.drawImage(img, 0, 0, bases.w, bases.h);

  octx.globalCompositeOperation = 'source-over';
  ARROW_SPRITE_CACHE.set(cacheKey, cv);
  return cv;
}

// --- Cached soft localized arrowhead glow sprites (60 FPS zero-shadowBlur!) ---
const GLOW_SPRITE_CACHE = new Map<string, HTMLCanvasElement>();

function getGlowSprite(color: string): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const cached = GLOW_SPRITE_CACHE.get(color);
  if (cached) return cached;
  const size = 64;
  const cv = document.createElement('canvas');
  cv.width = size;
  cv.height = size;
  const gctx = cv.getContext('2d');
  if (!gctx) return null;
  const half = size / 2;
  const grad = gctx.createRadialGradient(half, half, 1, half, half, half);
  grad.addColorStop(0, color);
  grad.addColorStop(0.42, color);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  gctx.globalAlpha = 0.58;
  gctx.fillStyle = grad;
  gctx.beginPath();
  gctx.arc(half, half, half, 0, Math.PI * 2);
  gctx.fill();
  GLOW_SPRITE_CACHE.set(color, cv);
  return cv;
}

// --- Static anodized slate board surface + recessed carved troughs cache ---
interface StaticBoardCache {
  canvas: HTMLCanvasElement;
  rows: number;
  cols: number;
  cellSize: number;
  pad: number;
  dpr: number;
  themeId: string;
  arrowsRef: ArrowData[];
  removedSnapshot: Set<string>;
  boardSurfaceLoaded: boolean;
  margin: number;
  boardW: number;
  boardH: number;
}

let STATIC_BOARD_CACHE: StaticBoardCache | null = null;

function sameRemovedIds(a: Set<string>, b: Set<string>): boolean {
  if (a.size !== b.size) return false;
  for (const id of a) {
    if (!b.has(id)) return false;
  }
  return true;
}

export function computeBoardMetrics(
  viewportW: number,
  viewportH: number,
  rows: number,
  cols: number,
  zoom = 1,
  panX = 0,
  panY = 0,
): BoardMetrics {
  const safeR = Math.max(1, rows);
  const safeC = Math.max(1, cols);
  // Slim outer frame margins so the huge packed maze fills nearly the full screen
  const sideMargin = viewportW < 450 ? 4 : 8;
  const vertMargin = viewportH < 340 ? 3 : viewportH < 480 ? 5 : 8;
  const availW = Math.max(140, viewportW - sideMargin * 2);
  const availH = Math.max(120, viewportH - vertMargin * 2);

  // Slim inner frame padding = cellSize * 0.30
  const padRatio = 0.3;
  const cellFromW = availW / (safeC + padRatio * 2 + 0.02);
  const cellFromH = availH / (safeR + padRatio * 2 + 0.02);
  const baseCellSize = Math.max(8, Math.min(cellFromW, cellFromH, 86));
  const safeZoom = Math.max(1, Math.min(3.5, zoom));
  const cellSize = baseCellSize * safeZoom;
  const pad = Math.max(3, cellSize * padRatio);

  const boardW = safeC * cellSize + pad * 2;
  const boardH = safeR * cellSize + pad * 2;

  const maxPanX = Math.max(0, (boardW - availW) / 2 + cellSize * 0.9);
  const maxPanY = Math.max(0, (boardH - availH) / 2 + cellSize * 0.9);
  const clampedPanX =
    safeZoom <= 1.01 ? 0 : Math.max(-maxPanX, Math.min(maxPanX, panX));
  const clampedPanY =
    safeZoom <= 1.01 ? 0 : Math.max(-maxPanY, Math.min(maxPanY, panY));

  const boardX = (viewportW - boardW) / 2 + clampedPanX;
  const boardY = (viewportH - boardH) / 2 + clampedPanY;

  return {
    boardX,
    boardY,
    boardW,
    boardH,
    rows: safeR,
    cols: safeC,
    cellSize,
    pad,
    zoom: safeZoom,
    panX: clampedPanX,
    panY: clampedPanY,
    baseCellSize,
  };
}

export function getCellRect(
  metrics: BoardMetrics,
  row: number,
  col: number,
): {x: number; y: number; size: number; cx: number; cy: number} {
  const x = metrics.boardX + metrics.pad + col * metrics.cellSize;
  const y = metrics.boardY + metrics.pad + row * metrics.cellSize;
  return {
    x,
    y,
    size: metrics.cellSize,
    cx: x + metrics.cellSize / 2,
    cy: y + metrics.cellSize / 2,
  };
}

function pointToSegmentDistSq(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number,
): number {
  const vx = bx - ax;
  const vy = by - ay;
  const lenSq = vx * vx + vy * vy;
  if (lenSq < 0.0001) {
    const dx = px - ax;
    const dy = py - ay;
    return dx * dx + dy * dy;
  }
  const t = Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / lenSq));
  const cx = ax + t * vx;
  const cy = ay + t * vy;
  const dx = px - cx;
  const dy = py - cy;
  return dx * dx + dy * dy;
}

/**
 * Generous invisible touch/pointer hit-testing along each slim sculpted arrow's
 * entire body, arrowhead tip, and tail cap (`Math.max(cellSize * 0.54, 15)`).
 */
export function hitTestArrow(
  px: number,
  py: number,
  metrics: BoardMetrics,
  arrows: ArrowData[],
  removedIds: Set<string>,
): ArrowData | null {
  const hitRadius = Math.max(metrics.cellSize * 0.54, 15);
  const hitRadiusSq = hitRadius * hitRadius;
  let bestArrow: ArrowData | null = null;
  let bestDistSq = hitRadiusSq;

  for (let i = arrows.length - 1; i >= 0; i -= 1) {
    const a = arrows[i];
    if (removedIds.has(a.id) || a.cells.length === 0) continue;

    if (a.cells.length === 1) {
      const r = getCellRect(metrics, a.cells[0].row, a.cells[0].col);
      const d2 = (px - r.cx) * (px - r.cx) + (py - r.cy) * (py - r.cy);
      if (d2 < bestDistSq) {
        bestDistSq = d2;
        bestArrow = a;
      }
      continue;
    }

    for (let s = 0; s < a.cells.length - 1; s += 1) {
      const r0 = getCellRect(metrics, a.cells[s].row, a.cells[s].col);
      const r1 = getCellRect(metrics, a.cells[s + 1].row, a.cells[s + 1].col);
      const d2 = pointToSegmentDistSq(px, py, r0.cx, r0.cy, r1.cx, r1.cy);
      if (d2 < bestDistSq) {
        bestDistSq = d2;
        bestArrow = a;
      }
    }

    // Also include slight forward protrusion of arrowhead tip
    const info = getExitInfo(a);
    const tipR = getCellRect(metrics, info.exitCell.row, info.exitCell.col);
    const dVec = DIR_DELTAS[info.exitDir];
    const headTipX = tipR.cx + dVec.dc * metrics.cellSize * 0.25;
    const headTipY = tipR.cy + dVec.dr * metrics.cellSize * 0.25;
    const headDistSq = (px - headTipX) * (px - headTipX) + (py - headTipY) * (py - headTipY);
    if (headDistSq < bestDistSq) {
      bestDistSq = headDistSq;
      bestArrow = a;
    }
  }
  return bestArrow;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  ctx.lineTo(x + rr, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
  ctx.lineTo(x, y + rr);
  ctx.quadraticCurveTo(x, y, x + rr, y);
  ctx.closePath();
}

function traceSmoothPolyline(
  ctx: CanvasRenderingContext2D,
  pts: Pt[],
  cornerRadius: number,
): void {
  if (pts.length === 0) return;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  if (pts.length === 1) {
    ctx.lineTo(pts[0].x + 0.01, pts[0].y);
    return;
  }
  if (pts.length === 2 || cornerRadius <= 0.5) {
    for (let i = 1; i < pts.length; i += 1) {
      ctx.lineTo(pts[i].x, pts[i].y);
    }
    return;
  }

  for (let i = 1; i < pts.length - 1; i += 1) {
    const pPrev = pts[i - 1];
    const pCurr = pts[i];
    const pNext = pts[i + 1];

    const v1x = pCurr.x - pPrev.x;
    const v1y = pCurr.y - pPrev.y;
    const v2x = pNext.x - pCurr.x;
    const v2y = pNext.y - pCurr.y;
    const len1 = Math.hypot(v1x, v1y);
    const len2 = Math.hypot(v2x, v2y);

    if (len1 < 0.5 || len2 < 0.5) {
      ctx.lineTo(pCurr.x, pCurr.y);
      continue;
    }

    const r = Math.min(cornerRadius, len1 * 0.49, len2 * 0.49);
    const sx = pCurr.x - (v1x / len1) * r;
    const sy = pCurr.y - (v1y / len1) * r;
    const ex = pCurr.x + (v2x / len2) * r;
    const ey = pCurr.y + (v2y / len2) * r;

    ctx.lineTo(sx, sy);
    ctx.quadraticCurveTo(pCurr.x, pCurr.y, ex, ey);
  }
  const last = pts[pts.length - 1];
  ctx.lineTo(last.x, last.y);
}

function getPolylineLength(track: Pt[]): number {
  let len = 0;
  for (let i = 1; i < track.length; i += 1) {
    len += Math.hypot(
      track[i].x - track[i - 1].x,
      track[i].y - track[i - 1].y,
    );
  }
  return len;
}

function slicePolylineByArcLength(
  track: Pt[],
  sStart: number,
  sEnd: number,
): Pt[] {
  if (track.length < 2 || sEnd <= sStart) return [];

  const cum: number[] = [0];
  for (let i = 1; i < track.length; i += 1) {
    const segLen = Math.hypot(
      track[i].x - track[i - 1].x,
      track[i].y - track[i - 1].y,
    );
    cum.push(cum[i - 1] + segLen);
  }

  const totalLen = cum[cum.length - 1];
  const a = Math.max(0, Math.min(totalLen, sStart));
  const b = Math.max(a, Math.min(totalLen, sEnd));
  if (b - a < 0.25) return [];

  const interp = (s: number): Pt => {
    for (let i = 1; i < track.length; i += 1) {
      if (s <= cum[i] || i === track.length - 1) {
        const seg = Math.max(0.0001, cum[i] - cum[i - 1]);
        const t = Math.max(0, Math.min(1, (s - cum[i - 1]) / seg));
        return {
          x: track[i - 1].x + (track[i].x - track[i - 1].x) * t,
          y: track[i - 1].y + (track[i].y - track[i - 1].y) * t,
        };
      }
    }
    return track[track.length - 1];
  };

  const out: Pt[] = [interp(a)];
  for (let i = 1; i < track.length - 1; i += 1) {
    if (cum[i] > a + 0.5 && cum[i] < b - 0.5) {
      out.push(track[i]);
    }
  }
  out.push(interp(b));
  return out;
}

function buildExtendedTrack(
  orderedCells: GridCell[],
  exitDir: Direction,
  metrics: BoardMetrics,
  extraForwardPx: number,
): {pts: Pt[]; bodyLen: number} {
  const pts: Pt[] = orderedCells.map((c) => {
    const r = getCellRect(metrics, c.row, c.col);
    return {x: r.cx, y: r.cy};
  });
  let bodyLen = getPolylineLength(pts);
  const d = DIR_DELTAS[exitDir];
  const tip = pts[pts.length - 1];
  if (pts.length === 1) {
    const stubLen = metrics.cellSize * 0.45;
    pts.unshift({x: tip.x - d.dc * stubLen, y: tip.y - d.dr * stubLen});
    bodyLen = stubLen;
  }
  pts.push({
    x: tip.x + d.dc * Math.max(metrics.cellSize * 0.25, extraForwardPx),
    y: tip.y + d.dr * Math.max(metrics.cellSize * 0.25, extraForwardPx),
  });
  return {pts, bodyLen};
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
): void {
  const imgAr = img.naturalWidth / Math.max(1, img.naturalHeight);
  const boxAr = w / Math.max(1, h);
  let drawW = w;
  let drawH = h;
  let dx = x;
  let dy = y;
  if (boxAr > imgAr) {
    drawW = w;
    drawH = w / imgAr;
    dy = y + (h - drawH) / 2;
  } else {
    drawH = h;
    drawW = h * imgAr;
    dx = x + (w - drawW) / 2;
  }
  ctx.drawImage(img, dx, dy, drawW, drawH);
}

function drawCoverBackground(
  ctx: CanvasRenderingContext2D,
  bgImg: HTMLImageElement | null | undefined,
  w: number,
  h: number,
  theme: BoardTheme,
): void {
  ctx.fillStyle = theme.bg;
  ctx.fillRect(0, 0, w, h);

  if (bgImg && bgImg.complete && bgImg.naturalWidth > 0) {
    drawCoverImage(ctx, bgImg, 0, 0, w, h);
  } else {
    const grad = ctx.createRadialGradient(
      w * 0.5,
      h * 0.48,
      Math.max(10, Math.min(w, h) * 0.06),
      w * 0.5,
      h * 0.5,
      Math.max(w, h) * 0.72,
    );
    grad.addColorStop(0, '#1c2333');
    grad.addColorStop(1, theme.bg);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  }

  if (theme.bgTintAlpha > 0) {
    ctx.fillStyle = theme.bgTintColor;
    ctx.globalAlpha = theme.bgTintAlpha;
    ctx.fillRect(0, 0, w, h);
    ctx.globalAlpha = 1;
  }
}

function easeInCubic(t: number): number {
  const u = Math.max(0, Math.min(1, t));
  return u * u * u;
}

function easeOutCubic(t: number): number {
  const u = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - u, 3);
}

/**
 * Renders the static anodized brushed-slate board slab (`maze_board_surface.png`),
 * machined chamfered dark-steel border, corner precision accents, subtle grid dots,
 * and finely machined narrow recessed troughs (`troughW = cellSize * 0.43`).
 */
function paintStaticBoardContents(
  ctx: CanvasRenderingContext2D,
  originX: number,
  originY: number,
  boardW: number,
  boardH: number,
  rows: number,
  cols: number,
  cellSize: number,
  pad: number,
  theme: BoardTheme,
  boardSurfaceImg: HTMLImageElement | null | undefined,
  arrows: ArrowData[],
  removedIds: Set<string>,
  withShadow: boolean,
): void {
  const frameRadius = Math.max(10, Math.min(boardW, boardH) * 0.036);
  const geom = getArrowGeometry(cellSize);

  // Outer drop shadow separating the machined slab from deep charcoal backdrop
  ctx.save();
  if (withShadow) {
    ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
    ctx.shadowBlur = 24;
    ctx.shadowOffsetY = 10;
  }
  ctx.fillStyle = theme.boardPlateFill;
  drawRoundedRect(ctx, originX, originY, boardW, boardH, frameRadius);
  ctx.fill();
  ctx.restore();

  // Clip brushed anodized slate-carbon texture inside the chamfered frame
  ctx.save();
  drawRoundedRect(ctx, originX, originY, boardW, boardH, frameRadius);
  ctx.clip();

  if (
    boardSurfaceImg &&
    boardSurfaceImg.complete &&
    boardSurfaceImg.naturalWidth > 0
  ) {
    drawCoverImage(ctx, boardSurfaceImg, originX, originY, boardW, boardH);
    // Subtle theme tint wash so all 4 star-unlocked dark themes harmonize cleanly
    ctx.fillStyle = theme.boardPlateFill;
    ctx.globalAlpha = theme.id === 'neon_slate' ? 0.22 : 0.42;
    ctx.fillRect(originX, originY, boardW, boardH);
    ctx.globalAlpha = 1;
  } else {
    const plateGrad = ctx.createLinearGradient(originX, originY, originX, originY + boardH);
    plateGrad.addColorStop(0, liftColor(theme.boardPlateFill, 0.06));
    plateGrad.addColorStop(1, shadeColor(theme.boardPlateFill, 0.85));
    ctx.fillStyle = plateGrad;
    ctx.fillRect(originX, originY, boardW, boardH);
  }

  // Faint diagonal satin sheen over slab top edge
  const sheen = ctx.createLinearGradient(originX, originY, originX, originY + boardH * 0.45);
  sheen.addColorStop(0, 'rgba(255, 255, 255, 0.05)');
  sheen.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(originX, originY, boardW, boardH * 0.45);

  // Subtle recessed perimeter groove inside the anodized bezel
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.38)';
  ctx.lineWidth = Math.max(1.5, Math.min(3, cellSize * 0.05));
  drawRoundedRect(
    ctx,
    originX + 4,
    originY + 4,
    boardW - 8,
    boardH - 8,
    Math.max(6, frameRadius - 4),
  );
  ctx.stroke();

  // Subtle corner precision screw / chamfer rivet accents
  const screwOffset = Math.max(5.5, Math.min(11, pad * 0.65));
  const screwR = Math.max(1.2, Math.min(2.4, cellSize * 0.055));
  const corners: Pt[] = [
    {x: originX + screwOffset, y: originY + screwOffset},
    {x: originX + boardW - screwOffset, y: originY + screwOffset},
    {x: originX + screwOffset, y: originY + boardH - screwOffset},
    {x: originX + boardW - screwOffset, y: originY + boardH - screwOffset},
  ];
  for (const sc of corners) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.48)';
    ctx.beginPath();
    ctx.arc(sc.x, sc.y, Math.max(0, screwR), 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = 0.7;
    ctx.stroke();
  }

  // Subtle precision grid center dots (faint, visible in cleared spaces)
  ctx.fillStyle = theme.gridDotColor;
  const dotR = Math.max(0.65, Math.min(1.4, cellSize * 0.032));
  for (let r = 0; r < rows; r += 1) {
    const cy = originY + pad + r * cellSize + cellSize / 2;
    for (let c = 0; c < cols; c += 1) {
      const cx = originX + pad + c * cellSize + cellSize / 2;
      ctx.beginPath();
      ctx.arc(cx, cy, Math.max(0, dotR), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Finely machined narrow recessed inset troughs (`troughW = cellSize * 0.43`)
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const lipOffset = Math.min(0.85, Math.max(0.4, cellSize * 0.024));

  for (let i = 0; i < arrows.length; i += 1) {
    const a = arrows[i];
    if (a.cells.length === 0) continue;
    const pts: Pt[] = new Array(a.cells.length);
    for (let j = 0; j < a.cells.length; j += 1) {
      const cell = a.cells[j];
      pts[j] = {
        x: originX + pad + cell.col * cellSize + cellSize / 2,
        y: originY + pad + cell.row * cellSize + cellSize / 2,
      };
    }
    const isCleared = removedIds.has(a.id);

    // Subtle bottom-right lip highlight (machined bevel catching overhead light)
    ctx.save();
    ctx.translate(lipOffset * 0.65, lipOffset * 0.85);
    traceSmoothPolyline(ctx, pts, geom.cornerR);
    ctx.strokeStyle = isCleared
      ? 'rgba(255, 255, 255, 0.02)'
      : 'rgba(255, 255, 255, 0.068)';
    ctx.lineWidth = geom.troughW + Math.min(1.0, Math.max(0.6, cellSize * 0.032));
    ctx.stroke();
    ctx.restore();

    // Recessed trough floor
    traceSmoothPolyline(ctx, pts, geom.cornerR);
    ctx.strokeStyle = isCleared
      ? 'rgba(8, 12, 18, 0.38)'
      : 'rgba(7, 11, 18, 0.88)';
    ctx.lineWidth = geom.troughW;
    ctx.stroke();

    // Faint top-left inner carved shadow
    ctx.save();
    ctx.translate(-lipOffset * 0.45, -lipOffset * 0.55);
    traceSmoothPolyline(ctx, pts, geom.cornerR);
    ctx.strokeStyle = isCleared
      ? 'rgba(0, 0, 0, 0.14)'
      : 'rgba(0, 0, 0, 0.36)';
    ctx.lineWidth = Math.max(1.2, geom.troughW - Math.max(1.0, cellSize * 0.07));
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore(); // End slab clip

  // Crisp dark steel outer rim (`#2a3347`) + top specular hairline
  ctx.save();
  ctx.strokeStyle = theme.id === 'neon_slate' ? '#2a3347' : theme.boardFrameBorder;
  ctx.lineWidth = 2.4;
  drawRoundedRect(ctx, originX, originY, boardW, boardH, frameRadius);
  ctx.stroke();

  ctx.strokeStyle = theme.boardFrameHighlight;
  ctx.lineWidth = 1;
  drawRoundedRect(
    ctx,
    originX + 1.6,
    originY + 1.6,
    boardW - 3.2,
    boardH - 3.2,
    Math.max(8, frameRadius - 1.6),
  );
  ctx.stroke();
  ctx.restore();
}

function getOrBuildStaticBoard(
  metrics: BoardMetrics,
  theme: BoardTheme,
  boardSurfaceImg: HTMLImageElement | null | undefined,
  arrows: ArrowData[],
  removedIds: Set<string>,
): StaticBoardCache | null {
  if (typeof document === 'undefined') return null;
  const baseDpr = Math.min(window.devicePixelRatio || 1, 2);
  const margin = 26;
  const logW = metrics.boardW + margin * 2;
  const logH = metrics.boardH + margin * 2;
  // Cap offscreen backing texture cleanly so huge zoomed-in 24x30 boards stay cached at 60 FPS!
  const maxDim = Math.max(logW, logH, 1);
  const dpr = Math.min(baseDpr, 2400 / maxDim);
  const pxW = Math.ceil(logW * dpr);
  const pxH = Math.ceil(logH * dpr);

  if (pxW <= 0 || pxH <= 0 || dpr < 0.35) {
    return null;
  }

  const surfaceReady = Boolean(
    boardSurfaceImg && boardSurfaceImg.complete && boardSurfaceImg.naturalWidth > 0,
  );
  const c = STATIC_BOARD_CACHE;
  if (
    c &&
    c.rows === metrics.rows &&
    c.cols === metrics.cols &&
    Math.abs(c.cellSize - metrics.cellSize) < 0.05 &&
    Math.abs(c.pad - metrics.pad) < 0.05 &&
    Math.abs(c.dpr - dpr) < 0.01 &&
    c.themeId === theme.id &&
    c.arrowsRef === arrows &&
    c.boardSurfaceLoaded === surfaceReady &&
    sameRemovedIds(c.removedSnapshot, removedIds)
  ) {
    return c;
  }

  const canvas = c ? c.canvas : document.createElement('canvas');
  if (canvas.width !== pxW || canvas.height !== pxH) {
    canvas.width = pxW;
    canvas.height = pxH;
  }
  const octx = canvas.getContext('2d');
  if (!octx) return null;

  octx.setTransform(dpr, 0, 0, dpr, 0, 0);
  octx.clearRect(0, 0, logW, logH);
  paintStaticBoardContents(
    octx,
    margin,
    margin,
    metrics.boardW,
    metrics.boardH,
    metrics.rows,
    metrics.cols,
    metrics.cellSize,
    metrics.pad,
    theme,
    boardSurfaceImg,
    arrows,
    removedIds,
    true,
  );

  const next: StaticBoardCache = {
    canvas,
    rows: metrics.rows,
    cols: metrics.cols,
    cellSize: metrics.cellSize,
    pad: metrics.pad,
    dpr,
    themeId: theme.id,
    arrowsRef: arrows,
    removedSnapshot: new Set(removedIds),
    boardSurfaceLoaded: surfaceReady,
    margin,
    boardW: metrics.boardW,
    boardH: metrics.boardH,
  };
  STATIC_BOARD_CACHE = next;
  return next;
}

/**
 * Draws the custom sculpted PNG arrowhead (`arrow_head_master`) color-tinted
 * with beveled 3D enamel shading, rotated cleanly to exit tangent angle.
 * Includes a crisp procedural beveled fallback ONLY while image finishes loading.
 */
function drawSculptedArrowhead(
  ctx: CanvasRenderingContext2D,
  tipX: number,
  tipY: number,
  angle: number,
  geom: ArrowGeometry,
  color: string,
  headImg: HTMLImageElement | null | undefined,
  reducedMotion: boolean,
  glowColor: string,
  glowScale: number,
  sizeScale: number,
): void {
  const headW = geom.headWidth * sizeScale;
  const headL = geom.headLen * sizeScale;

  ctx.save();
  ctx.translate(tipX, tipY);
  ctx.rotate(angle);

  // Crisp localized tip glow centered near arrowhead front (never muddy on dense boards)
  if (!reducedMotion && glowScale > 0.05) {
    const sprite = getGlowSprite(glowColor);
    if (sprite) {
      const glowRad = Math.max(4.5, headW * 0.58 * glowScale);
      ctx.save();
      ctx.globalAlpha = Math.min(0.48, 0.22 * glowScale);
      ctx.drawImage(sprite, -glowRad * 0.68, -glowRad, glowRad * 2, glowRad * 2);
      ctx.restore();
    }
  }

  // Contact drop shadow beneath the arrowhead in world space (scaled cleanly for slim arrows)
  const tinted = getTintedSprite('head', headImg, color);
  if (tinted) {
    const shX = Math.min(1.4, Math.max(0.55, headW * 0.09));
    const shY = Math.min(2.0, Math.max(0.85, headW * 0.14));
    const cos = Math.cos(-angle);
    const sin = Math.sin(-angle);
    const sx = shX * cos - shY * sin;
    const sy = shX * sin + shY * cos;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.globalAlpha = 0.4;
    ctx.drawImage(tinted, -headL * 0.58, -headW / 2, headL, headW);
    ctx.restore();

    // Draw tinted sculpted high-res arrowhead aligned cleanly onto shaft tip
    // (rear socket spans [-0.58*L, -0.35*L], solid chevron belly covers [-0.35*L, +0.42*L])
    ctx.drawImage(tinted, -headL * 0.58, -headW / 2, headL, headW);
  } else {
    // Clean procedural multi-layer beveled fallback ONLY until PNG finishes loading
    const rim = shadeColor(color, 0.58);
    const hi = liftColor(color, 0.35);
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(headL * 0.42, 0);
    ctx.lineTo(-headL * 0.44, -headW * 0.48);
    ctx.lineTo(-headL * 0.24, 0);
    ctx.lineTo(-headL * 0.44, headW * 0.48);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = rim;
    ctx.lineWidth = Math.max(1.5, headW * 0.08);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(headL * 0.3, 0);
    ctx.lineTo(-headL * 0.24, -headW * 0.22);
    ctx.lineTo(-headL * 0.16, 0);
    ctx.closePath();
    ctx.fillStyle = hi;
    ctx.globalAlpha = 0.5;
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  ctx.restore();
}

/**
 * Draws the custom sculpted circular tail finial (`arrow_tail_cap`) color-tinted
 * with exact 1:1 aspect ratio at the arrow's tail anchor.
 */
function drawSculptedTailCap(
  ctx: CanvasRenderingContext2D,
  tailX: number,
  tailY: number,
  geom: ArrowGeometry,
  color: string,
  tailImg: HTMLImageElement | null | undefined,
  sizeScale: number,
): void {
  const diam = geom.tailDiameter * sizeScale;
  const r = diam / 2;
  const tinted = getTintedSprite('tail', tailImg, color);

  if (tinted) {
    const shX = Math.min(1.0, Math.max(0.45, r * 0.24));
    const shY = Math.min(1.6, Math.max(0.7, r * 0.38));
    ctx.save();
    ctx.globalAlpha = 0.36;
    ctx.fillStyle = '#000000';
    ctx.beginPath();
    ctx.arc(tailX + shX, tailY + shY, Math.max(0, r * 0.94), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.drawImage(
      tinted,
      tailX - r,
      tailY - r,
      diam,
      diam * ARROW_TAIL_ASPECT,
    );
  } else {
    // Clean procedural beveled fallback ONLY until PNG finishes loading
    const rim = shadeColor(color, 0.58);
    ctx.fillStyle = rim;
    ctx.beginPath();
    ctx.arc(tailX, tailY, Math.max(0, r), 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(tailX, tailY, Math.max(0, r * 0.84), 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = shadeColor(color, 0.65);
    ctx.lineWidth = Math.max(1, r * 0.14);
    ctx.beginPath();
    ctx.arc(tailX, tailY, Math.max(0, r * 0.45), 0, Math.PI * 2);
    ctx.stroke();
  }
}

/**
 * Draws a single sculpted 3-layer beveled polyline arrow (contact shadow,
 * outer anodized rim, vivid enamel core, highlight spine, top specular
 * filament, color-tinted tail cap PNG, and color-tinted arrowhead PNG).
 */
function drawSculptedPolylineArrow(
  ctx: CanvasRenderingContext2D,
  rawPts: Pt[],
  fallbackDir: Direction,
  geom: ArrowGeometry,
  color: string,
  headImg: HTMLImageElement | null | undefined,
  tailImg: HTMLImageElement | null | undefined,
  opts: {
    sizeScale?: number;
    glowColor?: string;
    glowScale?: number;
    reducedMotion?: boolean;
    liftHalo?: boolean;
    haloAlpha?: number;
    haloBlur?: number;
    clueClarity?: boolean;
    shadowOffset?: number;
  } = {},
): void {
  if (rawPts.length === 0) return;

  const sizeScale = opts.sizeScale ?? 1;
  const glowColor = opts.glowColor ?? color;
  const glowScale = opts.glowScale ?? 0.85;
  const reducedMotion = opts.reducedMotion ?? false;
  const shadowScale = opts.shadowOffset ?? 1;

  const shaftW = geom.shaftW * sizeScale;
  const rimW = shaftW + Math.max(1.2, geom.outerRimW - geom.shaftW) * sizeScale;
  const spineW = shaftW * 0.4;
  const specW = Math.max(0.6, shaftW * 0.14);
  const headLen = geom.headLen * sizeScale;

  // Ensure at least 2 points for tangent direction
  let fullPts = rawPts;
  if (fullPts.length === 1) {
    const d = DIR_DELTAS[fallbackDir];
    const stub = geom.shaftW * 0.7;
    fullPts = [
      {x: fullPts[0].x - d.dc * stub, y: fullPts[0].y - d.dr * stub},
      fullPts[0],
    ];
  }

  const totalLen = getPolylineLength(fullPts);
  const tipPt = fullPts[fullPts.length - 1];
  const prevPt = fullPts[Math.max(0, fullPts.length - 2)];
  const tipAngle =
    Math.hypot(tipPt.x - prevPt.x, tipPt.y - prevPt.y) > 0.5
      ? Math.atan2(tipPt.y - prevPt.y, tipPt.x - prevPt.x)
      : DIR_TO_RAD[fallbackDir];

  // Trim shaft end cleanly back behind the arrowhead tip so rounded shaft caps
  // sit tucked INSIDE the widest solid belly of the PNG arrowhead (ZERO gap, ZERO poke-out!)
  const trimBack = Math.min(totalLen * 0.55, headLen * 0.44);
  const shaftPts =
    trimBack > 0.5 && totalLen > 1
      ? slicePolylineByArcLength(fullPts, 0, totalLen - trimBack)
      : fullPts;
  const drawPts = shaftPts.length >= 2 ? shaftPts : fullPts;

  const rimColor = shadeColor(color, 0.58);
  const spineColor = liftColor(color, 0.24);
  const specColor = 'rgba(255, 255, 255, 0.44)';

  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // 1. Contact Drop Shadow beneath slim body ribbon inside carved trough
  const bodyShX = Math.min(1.4, Math.max(0.6, shaftW * 0.22)) * shadowScale;
  const bodyShY = Math.min(2.1, Math.max(0.95, shaftW * 0.34)) * shadowScale;
  ctx.save();
  ctx.translate(bodyShX, bodyShY);
  traceSmoothPolyline(ctx, drawPts, geom.cornerR);
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.5)';
  ctx.lineWidth = rimW + Math.min(0.9, Math.max(0.4, shaftW * 0.14));
  ctx.stroke();
  ctx.restore();

  // Optional active lift / hint halo
  if (opts.liftHalo && !reducedMotion) {
    ctx.save();
    ctx.shadowColor = glowColor;
    ctx.shadowBlur = opts.haloBlur ?? 10;
    ctx.strokeStyle = glowColor;
    ctx.globalAlpha = opts.haloAlpha ?? 0.5;
    traceSmoothPolyline(ctx, drawPts, geom.cornerR);
    ctx.lineWidth = rimW + 1.2;
    ctx.stroke();
    ctx.restore();
  } else if (opts.clueClarity && !reducedMotion) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.2;
    traceSmoothPolyline(ctx, drawPts, geom.cornerR);
    ctx.lineWidth = rimW + 1.8;
    ctx.stroke();
    ctx.restore();
  }

  // 2. Sculpted 3-Layer Beveled Body Ribbon:
  // Layer A: Outer darker anodized bevel rim
  traceSmoothPolyline(ctx, drawPts, geom.cornerR);
  ctx.strokeStyle = rimColor;
  ctx.lineWidth = rimW;
  ctx.stroke();

  // Layer B: Core saturated neon enamel body
  ctx.strokeStyle = color;
  ctx.lineWidth = shaftW;
  ctx.stroke();

  // Layer C: Inner highlight spine (shaftW * 0.40)
  ctx.strokeStyle = spineColor;
  ctx.lineWidth = spineW;
  ctx.stroke();

  // Layer D: Crisp narrow top specular filament (shaftW * 0.14)
  ctx.save();
  ctx.translate(0, -Math.max(0.3, shaftW * 0.08));
  traceSmoothPolyline(ctx, drawPts, geom.cornerR);
  ctx.strokeStyle = specColor;
  ctx.lineWidth = specW;
  ctx.stroke();
  ctx.restore();

  // 3. Sculpted Tail Cap PNG (`arrow_tail_cap`) at tail start
  const tailPt = fullPts[0];
  drawSculptedTailCap(ctx, tailPt.x, tailPt.y, geom, color, tailImg, sizeScale);

  // 4. Sculpted Arrowhead PNG (`arrow_head_master`) tucked seamlessly onto tip
  drawSculptedArrowhead(
    ctx,
    tipPt.x,
    tipPt.y,
    tipAngle,
    geom,
    color,
    headImg,
    reducedMotion,
    glowColor,
    glowScale,
    sizeScale,
  );
}

export function renderBoard(params: RenderBoardContext): BoardMetrics {
  const {
    ctx,
    width,
    height,
    rows,
    cols,
    theme,
    assets,
    arrows,
    removedIds,
    hoverId,
    pressedId,
    pressedScale,
    keyboardFocusId,
    clueClarity,
    assistOn,
    reducedMotion,
    timeSec,
    zoom,
    panX,
    panY,
    exitAnims,
    recoilAnims,
    particles,
    hint,
    hintSparkRenderer,
    hintSparkAnim,
    hintLabels,
    getPreviewPath,
  } = params;

  ctx.imageSmoothingEnabled = true;

  const headImg = assets['arrow_head_master'];
  const tailImg = assets['arrow_tail_cap'];
  const boardSurfaceImg = assets['maze_board_surface'];

  // 1. Deep charcoal-navy ambient backdrop
  drawCoverBackground(ctx, assets['bg_ivory_minimal'], width, height, theme);

  // 2. Responsive compact rectangular maze frame metrics (supports zoom & pan)
  const metrics = computeBoardMetrics(width, height, rows, cols, zoom, panX, panY);
  const geom = getArrowGeometry(metrics.cellSize);

  // 3. Cached anodized slate board slab + perimeter groove + recessed troughs
  const cachedBoard = getOrBuildStaticBoard(
    metrics,
    theme,
    boardSurfaceImg,
    arrows,
    removedIds,
  );
  if (cachedBoard) {
    ctx.drawImage(
      cachedBoard.canvas,
      metrics.boardX - cachedBoard.margin,
      metrics.boardY - cachedBoard.margin,
      cachedBoard.boardW + cachedBoard.margin * 2,
      cachedBoard.boardH + cachedBoard.margin * 2,
    );
  } else {
    paintStaticBoardContents(
      ctx,
      metrics.boardX,
      metrics.boardY,
      metrics.boardW,
      metrics.boardH,
      metrics.rows,
      metrics.cols,
      metrics.cellSize,
      metrics.pad,
      theme,
      boardSurfaceImg,
      arrows,
      removedIds,
      false,
    );
  }

  // Focus & Hint detection
  const focusId = hoverId ?? keyboardFocusId ?? pressedId ?? hint.targetId;
  const focusArrow = focusId
    ? arrows.find((a) => a.id === focusId && !removedIds.has(a.id)) ?? null
    : null;

  // 4. Hint Tier 2+ OR Assist Mode: animated dotted exit-ray preview straight to board edge
  const showPathArrow =
    hint.tier >= 2 && hint.targetId
      ? arrows.find((a) => a.id === hint.targetId && !removedIds.has(a.id)) ?? null
      : assistOn && focusArrow
        ? focusArrow
        : null;

  if (showPathArrow) {
    const preview =
      hint.tier >= 2 && hint.targetId === showPathArrow.id && hint.effectiveDir
        ? {
            clear: true,
            effectiveDir: hint.effectiveDir,
            pathCells: hint.pathCells,
          }
        : getPreviewPath(showPathArrow);
    const info = getExitInfo(showPathArrow);
    const startRect = getCellRect(metrics, info.exitCell.row, info.exitCell.col);
    const d = DIR_DELTAS[preview.effectiveDir];
    const baseColor = preview.clear ? '#FACC15' : theme.error;

    ctx.save();
    ctx.strokeStyle = baseColor;
    ctx.lineWidth = Math.max(1.5, Math.min(3.0, metrics.cellSize * 0.07));
    ctx.setLineDash([metrics.cellSize * 0.22, metrics.cellSize * 0.14]);
    ctx.lineDashOffset = reducedMotion ? 0 : -timeSec * 48;
    ctx.globalAlpha = preview.clear ? 0.9 : 0.72;
    ctx.beginPath();
    ctx.moveTo(startRect.cx, startRect.cy);
    const targetDist = preview.clear
      ? (preview.pathCells.length + 0.85) * metrics.cellSize
      : Math.max(0.45, preview.pathCells.length + 0.5) * metrics.cellSize;
    ctx.lineTo(startRect.cx + d.dc * targetDist, startRect.cy + d.dr * targetDist);
    ctx.stroke();
    ctx.restore();
  }

  // Index active recoil animations
  const recoilMap = new Map<string, ActiveRecoilAnim>();
  const blockerPulseSet = new Set<string>();
  for (let i = 0; i < recoilAnims.length; i += 1) {
    const r = recoilAnims[i];
    recoilMap.set(r.arrowId, r);
    if (r.blockerId) blockerPulseSet.add(r.blockerId);
  }

  // 5. Independent Interactive Sculpted Arrows (static layer first, active/hovered on top!)
  const topArrows: ArrowData[] = [];
  const staticArrows: ArrowData[] = [];
  for (let i = 0; i < arrows.length; i += 1) {
    const a = arrows[i];
    if (removedIds.has(a.id) || a.cells.length === 0) continue;
    if (
      a.id === hoverId ||
      a.id === pressedId ||
      a.id === keyboardFocusId ||
      a.id === hint.targetId ||
      recoilMap.has(a.id) ||
      blockerPulseSet.has(a.id)
    ) {
      topArrows.push(a);
    } else {
      staticArrows.push(a);
    }
  }

  const drawSingleArrow = (a: ArrowData, isTopLayer: boolean) => {
    const recoil = recoilMap.get(a.id);
    const isBlocker = blockerPulseSet.has(a.id);
    const isHovered = hoverId === a.id || keyboardFocusId === a.id;
    const isPressed = pressedId === a.id;
    const isHinted = hint.targetId === a.id;

    // Fast viewport culling when zoomed in
    if (!isTopLayer && metrics.zoom > 1.05) {
      let minR = a.cells[0].row;
      let maxR = minR;
      let minC = a.cells[0].col;
      let maxC = minC;
      for (let ci = 1; ci < a.cells.length; ci += 1) {
        const cc = a.cells[ci];
        if (cc.row < minR) minR = cc.row;
        if (cc.row > maxR) maxR = cc.row;
        if (cc.col < minC) minC = cc.col;
        if (cc.col > maxC) maxC = cc.col;
      }
      const x0 = metrics.boardX + metrics.pad + minC * metrics.cellSize - metrics.cellSize;
      const x1 = metrics.boardX + metrics.pad + (maxC + 1) * metrics.cellSize + metrics.cellSize;
      const y0 = metrics.boardY + metrics.pad + minR * metrics.cellSize - metrics.cellSize;
      const y1 = metrics.boardY + metrics.pad + (maxR + 1) * metrics.cellSize + metrics.cellSize;
      if (x1 < 0 || x0 > width || y1 < 0 || y0 > height) return;
    }

    const info = getExitInfo(a);
    const baseColor =
      theme.arrowPalette[a.colorIndex % theme.arrowPalette.length] ?? '#38BDF8';

    // Exact curved-path collision recoil on blocked tap
    let advancePx = 0;
    let errorFlash = 0;
    let shakeX = 0;
    let shakeY = 0;
    if (recoil) {
      const p = Math.min(1, recoil.elapsed / Math.max(0.01, recoil.duration));
      if (p < 0.34) {
        const u = easeOutCubic(p / 0.34);
        advancePx = recoil.contactDistPx * u;
        errorFlash = u * 0.35;
      } else if (p < 0.6) {
        const u = (p - 0.34) / 0.26;
        advancePx = recoil.contactDistPx;
        errorFlash = 1 - u * 0.15;
        if (!reducedMotion) {
          const d = DIR_DELTAS[recoil.effectiveDir];
          const vib =
            Math.sin(u * Math.PI * 5) *
            (1 - u) *
            Math.min(4.5, metrics.cellSize * 0.09);
          shakeX = -d.dr * vib;
          shakeY = d.dc * vib;
        }
      } else {
        const u = (p - 0.6) / 0.4;
        advancePx = recoil.contactDistPx * (1 - easeOutCubic(u));
        errorFlash = (1 - u) * 0.85;
      }
    }

    let drawPts: Pt[];
    let drawHeadDir: Direction = info.exitDir;
    if (recoil && recoil.orderedCells.length >= 1) {
      const ext = buildExtendedTrack(
        recoil.orderedCells,
        recoil.effectiveDir,
        metrics,
        recoil.contactDistPx + metrics.cellSize,
      );
      drawPts = slicePolylineByArcLength(ext.pts, advancePx, advancePx + ext.bodyLen);
      drawHeadDir = recoil.effectiveDir;
    } else {
      drawPts = new Array(info.orderedCells.length);
      for (let j = 0; j < info.orderedCells.length; j += 1) {
        const c = info.orderedCells[j];
        drawPts[j] = {
          x: metrics.boardX + metrics.pad + c.col * metrics.cellSize + metrics.cellSize / 2,
          y: metrics.boardY + metrics.pad + c.row * metrics.cellSize + metrics.cellSize / 2,
        };
      }
      drawHeadDir = info.exitDir;
    }
    if (drawPts.length === 0) return;

    const hintPulse =
      isHinted && !reducedMotion
        ? 0.5 + 0.5 * Math.sin(timeSec * 6.5)
        : isHinted
          ? 0.8
          : 0;

    // Warning flash tint (#FF6B4A) on collision recoil / blocker pulse
    const activeColor =
      errorFlash > 0.2 ? '#FF6B4A' : isBlocker ? '#F97316' : baseColor;

    const sizeScale = isPressed
      ? pressedScale
      : isHovered
        ? 1.07
        : isHinted
          ? 1.05 + hintPulse * 0.04
          : 1;

    const liftHalo = isTopLayer;
    const haloColor =
      errorFlash > 0.12
        ? '#FF6B4A'
        : isHinted && hint.tier === 3
          ? '#FACC15'
          : activeColor;

    ctx.save();
    if (shakeX !== 0 || shakeY !== 0) ctx.translate(shakeX, shakeY);
    if (isHovered && !isPressed && !reducedMotion) {
      ctx.translate(0, -1.2);
    }

    drawSculptedPolylineArrow(
      ctx,
      drawPts,
      drawHeadDir,
      geom,
      activeColor,
      headImg,
      tailImg,
      {
        sizeScale,
        glowColor: haloColor,
        glowScale:
          errorFlash > 0.2
            ? 1.4
            : isHinted
              ? 1.2 + hintPulse * 0.3
              : isHovered
                ? 1.18
                : 0.52,
        reducedMotion,
        liftHalo,
        haloBlur: isHinted ? 12 + hintPulse * 6 : errorFlash > 0.1 ? 15 : 10,
        haloAlpha:
          errorFlash > 0.1
            ? 0.72
            : isHinted
              ? 0.48 + hintPulse * 0.28
              : isHovered || isPressed
                ? 0.5
                : 0.36,
        clueClarity,
        shadowOffset: isHovered ? 1.45 : isPressed ? 0.6 : 1,
      },
    );

    // Bright impact spark burst at exact blocking collision point!
    if (recoil && errorFlash > 0.35 && recoil.blockerCell) {
      const br = getCellRect(metrics, recoil.blockerCell.row, recoil.blockerCell.col);
      const d = DIR_DELTAS[recoil.effectiveDir];
      const hitX = br.cx - d.dc * metrics.cellSize * 0.3;
      const hitY = br.cy - d.dr * metrics.cellSize * 0.3;
      const rad = Math.max(6, metrics.cellSize * 0.42 * errorFlash);
      if (Number.isFinite(hitX) && Number.isFinite(hitY) && Number.isFinite(rad)) {
        const flash = ctx.createRadialGradient(hitX, hitY, 1, hitX, hitY, rad);
        flash.addColorStop(0, 'rgba(255, 236, 170, 0.98)');
        flash.addColorStop(0.45, 'rgba(255, 107, 74, 0.78)');
        flash.addColorStop(1, 'rgba(239, 68, 68, 0)');
        ctx.fillStyle = flash;
        ctx.beginPath();
        ctx.arc(hitX, hitY, Math.max(0, rad), 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();
  };

  for (let i = 0; i < staticArrows.length; i += 1) {
    drawSingleArrow(staticArrows[i], false);
  }
  for (let i = 0; i < topArrows.length; i += 1) {
    drawSingleArrow(topArrows[i], true);
  }

  // 6. Exiting Sculpted Polyline Ribbons (sliding around every 90° bend with PNGs & fade-out!)
  for (let i = 0; i < exitAnims.length; i += 1) {
    const ex = exitAnims[i];
    const rawT = Math.min(1, ex.elapsed / Math.max(0.01, ex.duration));
    const eased = reducedMotion ? rawT : easeInCubic(rawT);
    const ext = buildExtendedTrack(
      ex.orderedCells,
      ex.effectiveDir,
      metrics,
      ex.totalExitDistPx,
    );
    const s = eased * ex.totalExitDistPx;
    const ribbon = slicePolylineByArcLength(ext.pts, s, s + ext.bodyLen);
    if (ribbon.length < 2) continue;

    const baseColor =
      theme.arrowPalette[ex.arrow.colorIndex % theme.arrowPalette.length] ??
      '#38BDF8';
    const alpha = rawT < 0.55 ? 1 : Math.max(0, 1 - (rawT - 0.55) / 0.45);

    ctx.save();
    ctx.globalAlpha = alpha;
    drawSculptedPolylineArrow(
      ctx,
      ribbon,
      ex.effectiveDir,
      geom,
      baseColor,
      headImg,
      tailImg,
      {
        sizeScale: 1.03,
        glowColor: baseColor,
        glowScale: 1.25,
        reducedMotion,
        liftHalo: true,
        haloBlur: 10,
        haloAlpha: 0.45,
        shadowOffset: 1.4,
      },
    );
    ctx.restore();
  }

  // 7. Hint Spark Beacon & Tier 3 Key-Move Badge
  if (hint.tier > 0 && hint.targetId && !removedIds.has(hint.targetId)) {
    const target = arrows.find((a) => a.id === hint.targetId);
    if (target) {
      const info = getExitInfo(target);
      const rect = getCellRect(metrics, info.exitCell.row, info.exitCell.col);
      const sparkSize = Math.max(24, metrics.cellSize * 0.85);
      const sx = rect.cx - sparkSize / 2;
      const sy = rect.cy - sparkSize / 2;

      if (hintSparkRenderer) {
        hintSparkRenderer.draw(
          ctx,
          hintSparkAnim,
          sx,
          sy,
          sparkSize,
          sparkSize,
          assets,
        );
      } else {
        ctx.save();
        const p = 0.8 + 0.22 * Math.sin(timeSec * 6);
        ctx.strokeStyle = '#FACC15';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(rect.cx, rect.cy, Math.max(0, sparkSize * 0.34 * p), 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      if (hint.tier >= 3) {
        ctx.save();
        const label =
          hint.unlocksCount > 0
            ? (hintLabels?.keyMove(hint.unlocksCount) ?? `KEY +${hint.unlocksCount}`)
            : (hintLabels?.freePath ?? 'FREE PATH');
        ctx.font = `700 10px ${SANS_FONT}`;
        const measured = ctx.measureText(label).width;
        const pw = Math.max(66, measured + 16);
        const ph = 20;
        const px = Math.max(8, Math.min(width - pw - 8, rect.cx - pw / 2));
        const py = Math.max(8, rect.y - ph - 6);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.94)';
        drawRoundedRect(ctx, px, py, pw, ph, ph / 2);
        ctx.fill();
        ctx.strokeStyle = '#FACC15';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.fillStyle = '#FDE047';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, px + pw / 2, py + ph / 2 + 0.5);
        ctx.restore();
      } else if (hint.tier === 2) {
        ctx.save();
        const label = hintLabels?.clearExit ?? 'CLEAR EXIT';
        ctx.font = `700 9.5px ${SANS_FONT}`;
        const measured = ctx.measureText(label).width;
        const pw = Math.max(68, measured + 14);
        const ph = 18;
        const px = Math.max(8, Math.min(width - pw - 8, rect.cx - pw / 2));
        const py = Math.max(8, rect.y - ph - 6);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
        drawRoundedRect(ctx, px, py, pw, ph, ph / 2);
        ctx.fill();
        ctx.strokeStyle = '#38BDF8';
        ctx.lineWidth = 1.2;
        ctx.stroke();

        ctx.fillStyle = '#7DD3FC';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, px + pw / 2, py + ph / 2 + 0.5);
        ctx.restore();
      }
    }
  }

  // 8. Neon Particles (trail dashes & celebration diamonds)
  for (let i = 0; i < particles.length; i += 1) {
    const p = particles[i];
    const ratio = Math.max(0, p.life / Math.max(0.01, p.maxLife));
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.globalAlpha = p.alpha * easeOutCubic(ratio);

    if (p.kind === 'dash') {
      ctx.fillStyle = p.color;
      drawRoundedRect(ctx, -p.size * 1.4, -p.size * 0.35, p.size * 2.8, p.size * 0.7, 2);
      ctx.fill();
    } else if (p.kind === 'ring') {
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(0, p.size * (2 - ratio)), 0, Math.PI * 2);
      ctx.stroke();
    } else {
      const r = Math.max(1, p.size);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.moveTo(0, -r * 1.15);
      ctx.lineTo(r * 1.1, 0);
      ctx.lineTo(0, r * 1.15);
      ctx.lineTo(-r * 1.1, 0);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  return metrics;
}
