export type Direction = 'N' | 'E' | 'S' | 'W';
export type ArrowKind = 'true';

export interface GridCell {
  row: number;
  col: number;
}

export interface ArrowData {
  id: string;
  /**
   * Ordered list of orthogonally adjacent grid cells forming the continuous
   * polyline path. `cells[0]` is the compact tail start-cap;
   * `cells[cells.length - 1]` is the honest glowing arrowhead tip showing the
   * exact exit direction.
   */
  cells: GridCell[];
  /** Anchor row (matches head cell row). */
  row: number;
  /** Anchor col (matches head cell col). */
  col: number;
  /** Honest exit direction at the head end (`cells[len - 1]`). */
  visibleDir: Direction;
  /** Palette index (0..4) assigned by greedy adjacency graph coloring. */
  colorIndex: number;
  /** Every arrow in Arrow Chaos is an honest true arrow. */
  kind: ArrowKind;
}

export type LevelBand =
  | 'Tangle Intro'
  | 'Dense Weave'
  | 'Deep Labyrinth'
  | 'Expert Knot'
  | 'Master Conduit'
  | 'Grandmaster Marathon'
  | 'Daily';

export interface LevelDef {
  id: number; // 1..1000 (or 0 for Daily Challenge)
  name: string;
  band: LevelBand;
  rows: number;
  cols: number;
  /** Max of rows and cols (kept for legacy callers). */
  gridSize: number;
  arrows: ArrowData[];
  moveLimit: number;
  goldenPath: string[];
  peelWaves: number;
  initialFreeCount: number;
  fillRatio: number;
  teachingTip?: string;
  dateKey?: string;
}

export interface PeelingStats {
  solvable: boolean;
  waves: number;
  initialFree: number;
  solution: string[];
}

export interface SolverResult {
  solvable: boolean;
  solution: string[];
  visitedStates: number;
}

export const TOTAL_LEVELS = 1000;
export const GENERATOR_VERSION = 'v6_slim_hard_labyrinth';

export const DIR_DELTAS: Record<Direction, {dr: number; dc: number}> = {
  N: {dr: -1, dc: 0},
  E: {dr: 0, dc: 1},
  S: {dr: 1, dc: 0},
  W: {dr: 0, dc: -1},
};

export const ALL_DIRS: Direction[] = ['N', 'E', 'S', 'W'];

export const OPPOSITE_DIR: Record<Direction, Direction> = {
  N: 'S',
  E: 'W',
  S: 'N',
  W: 'E',
};

export const DIR_TO_RAD: Record<Direction, number> = {
  N: -Math.PI / 2,
  E: 0,
  S: Math.PI / 2,
  W: Math.PI,
};

export function deltaToDir(dr: number, dc: number): Direction {
  if (Math.abs(dr) >= Math.abs(dc)) {
    return dr < 0 ? 'N' : 'S';
  }
  return dc < 0 ? 'W' : 'E';
}

/**
 * Computes the honest exit tip cell, exit direction vector, and ordered
 * polyline cell list from tail (`[0]`) to arrowhead tip (`[len - 1]`).
 */
export function getExitInfo(
  arrow: ArrowData,
  _removedIds?: Set<string>,
): {
  exitCell: GridCell;
  exitDir: Direction;
  orderedCells: GridCell[];
} {
  const cells = arrow.cells;
  const len = cells.length;

  if (len === 0) {
    return {
      exitCell: {row: arrow.row, col: arrow.col},
      exitDir: arrow.visibleDir,
      orderedCells: [{row: arrow.row, col: arrow.col}],
    };
  }

  if (len === 1) {
    return {
      exitCell: cells[0],
      exitDir: arrow.visibleDir,
      orderedCells: [cells[0]],
    };
  }

  const tip = cells[len - 1];
  const prev = cells[len - 2];
  return {
    exitCell: tip,
    exitDir: deltaToDir(tip.row - prev.row, tip.col - prev.col),
    orderedCells: cells,
  };
}

/**
 * Honest exit direction vector (always matches the glowing arrowhead).
 */
export function getEffectiveDirection(
  arrow: ArrowData,
  _removedIds?: Set<string>,
): Direction {
  return arrow.visibleDir;
}

/**
 * Fast grid-based occupancy check evaluating whether an arrow's straight ray
 * from its arrowhead tip to the board edge is completely unobstructed.
 */
export function checkArrowExit(
  arrow: ArrowData,
  activeArrows: ArrowData[],
  _removedIds: Set<string>,
  rows: number,
  cols: number = rows,
): {
  clear: boolean;
  effectiveDir: Direction;
  exitCell: GridCell;
  blocker: ArrowData | null;
  blockerCell: GridCell | null;
  pathCells: GridCell[];
} {
  const {exitCell, exitDir} = getExitInfo(arrow);
  const {dr, dc} = DIR_DELTAS[exitDir];

  const occ = new Int32Array(rows * cols);
  occ.fill(-1);
  for (let ai = 0; ai < activeArrows.length; ai += 1) {
    const a = activeArrows[ai];
    for (let ci = 0; ci < a.cells.length; ci += 1) {
      const cell = a.cells[ci];
      if (
        a.id === arrow.id &&
        cell.row === exitCell.row &&
        cell.col === exitCell.col
      ) {
        continue;
      }
      if (cell.row >= 0 && cell.row < rows && cell.col >= 0 && cell.col < cols) {
        occ[cell.row * cols + cell.col] = ai;
      }
    }
  }

  const pathCells: GridCell[] = [];
  let r = exitCell.row + dr;
  let c = exitCell.col + dc;
  while (r >= 0 && r < rows && c >= 0 && c < cols) {
    const hitIdx = occ[r * cols + c];
    if (hitIdx !== -1) {
      return {
        clear: false,
        effectiveDir: exitDir,
        exitCell,
        blocker: activeArrows[hitIdx],
        blockerCell: {row: r, col: c},
        pathCells,
      };
    }
    pathCells.push({row: r, col: c});
    r += dr;
    c += dc;
  }

  return {
    clear: true,
    effectiveDir: exitDir,
    exitCell,
    blocker: null,
    blockerCell: null,
    pathCells,
  };
}

/**
 * Returns all currently unobstructed (free) arrow IDs using a single flat grid pass.
 */
export function getClearArrowIds(
  arrows: ArrowData[],
  removedIds: Set<string>,
  rows: number,
  cols: number = rows,
): string[] {
  const occ = new Int32Array(rows * cols);
  occ.fill(-1);
  for (let i = 0; i < arrows.length; i += 1) {
    const a = arrows[i];
    if (removedIds.has(a.id)) continue;
    for (let j = 0; j < a.cells.length; j += 1) {
      const cell = a.cells[j];
      occ[cell.row * cols + cell.col] = i;
    }
  }

  const clear: string[] = [];
  for (let i = 0; i < arrows.length; i += 1) {
    const a = arrows[i];
    if (removedIds.has(a.id)) continue;
    const {dr, dc} = DIR_DELTAS[a.visibleDir];
    let r = a.row + dr;
    let c = a.col + dc;
    let blocked = false;
    while (r >= 0 && r < rows && c >= 0 && c < cols) {
      if (occ[r * cols + c] !== -1) {
        blocked = true;
        break;
      }
      r += dr;
      c += dc;
    }
    if (!blocked) clear.push(a.id);
  }
  return clear;
}

/**
 * Evaluates how many currently blocked arrows would immediately become FREE
 * if `candidateId` were removed. Used for the Tier 3 Key-Move Hint and the
 * `Chain Unlocker` achievement.
 */
export function countDirectUnlocks(
  arrows: ArrowData[],
  removedIds: Set<string>,
  candidateId: string,
  rows: number,
  cols: number = rows,
): number {
  const occ = new Int32Array(rows * cols);
  occ.fill(-1);
  let candIdx = -1;
  for (let i = 0; i < arrows.length; i += 1) {
    const a = arrows[i];
    if (a.id === candidateId) candIdx = i;
    if (removedIds.has(a.id)) continue;
    for (let j = 0; j < a.cells.length; j += 1) {
      const cell = a.cells[j];
      occ[cell.row * cols + cell.col] = i;
    }
  }
  if (candIdx === -1) return 0;

  let unlocks = 0;
  for (let i = 0; i < arrows.length; i += 1) {
    if (i === candIdx) continue;
    const a = arrows[i];
    if (removedIds.has(a.id)) continue;
    const {dr, dc} = DIR_DELTAS[a.visibleDir];
    let r = a.row + dr;
    let c = a.col + dc;
    let hitCand = false;
    let hitOther = false;
    while (r >= 0 && r < rows && c >= 0 && c < cols) {
      const hit = occ[r * cols + c];
      if (hit === candIdx) {
        hitCand = true;
      } else if (hit !== -1) {
        hitOther = true;
        break;
      }
      r += dr;
      c += dc;
    }
    if (hitCand && !hitOther) unlocks += 1;
  }
  return unlocks;
}

/**
 * Picks the highest-impact currently free arrow (maximizing immediate unlocks,
 * breaking ties by longer serpentine length).
 */
export function findBestFreeHintArrow(
  arrows: ArrowData[],
  removedIds: Set<string>,
  rows: number,
  cols: number = rows,
): {id: string; unlocks: number} | null {
  const freeIds = getClearArrowIds(arrows, removedIds, rows, cols);
  if (freeIds.length === 0) return null;

  let bestId = freeIds[0];
  let bestUnlocks = -1;
  let bestLen = -1;

  for (const id of freeIds) {
    const u = countDirectUnlocks(arrows, removedIds, id, rows, cols);
    const arrow = arrows.find((a) => a.id === id);
    const len = arrow?.cells.length ?? 0;
    if (u > bestUnlocks || (u === bestUnlocks && len > bestLen)) {
      bestUnlocks = u;
      bestLen = len;
      bestId = id;
    }
  }
  return {id: bestId, unlocks: Math.max(0, bestUnlocks)};
}

/**
 * Fast exact O(N*W*D) forward peeling verifier for honest-arrow mazes using
 * a flat integer occupancy grid. Confluent: solvable iff simultaneous wave
 * peeling empties the board.
 */
export function analyzeForwardPeeling(
  arrows: ArrowData[],
  rows: number,
  cols: number,
  initialRemoved?: Set<string>,
): PeelingStats {
  const n = arrows.length;
  const removed = new Uint8Array(n);
  const occ = new Int32Array(rows * cols);
  occ.fill(-1);

  let remaining = 0;
  for (let i = 0; i < n; i += 1) {
    if (initialRemoved?.has(arrows[i].id)) {
      removed[i] = 1;
      continue;
    }
    remaining += 1;
    const cells = arrows[i].cells;
    for (let j = 0; j < cells.length; j += 1) {
      occ[cells[j].row * cols + cells[j].col] = i;
    }
  }

  const solution: string[] = [];
  let waves = 0;
  let initialFree = 0;

  while (remaining > 0) {
    const wave: number[] = [];
    for (let i = 0; i < n; i += 1) {
      if (removed[i]) continue;
      const a = arrows[i];
      const {dr, dc} = DIR_DELTAS[a.visibleDir];
      let r = a.row + dr;
      let c = a.col + dc;
      let blocked = false;
      while (r >= 0 && r < rows && c >= 0 && c < cols) {
        if (occ[r * cols + c] !== -1) {
          blocked = true;
          break;
        }
        r += dr;
        c += dc;
      }
      if (!blocked) wave.push(i);
    }

    if (wave.length === 0) {
      return {solvable: false, waves, initialFree, solution};
    }

    if (waves === 0) initialFree = wave.length;
    waves += 1;

    for (let wi = 0; wi < wave.length; wi += 1) {
      const idx = wave[wi];
      removed[idx] = 1;
      remaining -= 1;
      solution.push(arrows[idx].id);
      const cells = arrows[idx].cells;
      for (let j = 0; j < cells.length; j += 1) {
        occ[cells[j].row * cols + cells[j].col] = -1;
      }
    }
  }

  return {solvable: true, waves, initialFree, solution};
}

export function solveLevel(
  level: Pick<LevelDef, 'arrows' | 'rows' | 'cols'>,
  initialRemoved: Set<string> = new Set(),
): SolverResult {
  const stats = analyzeForwardPeeling(
    level.arrows,
    level.rows,
    level.cols,
    initialRemoved,
  );
  return {
    solvable: stats.solvable,
    solution: stats.solution,
    visitedStates: stats.waves,
  };
}

// --- Deterministic Seeded PRNG (Mulberry32) ---
function createRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function isInside(r: number, c: number, rows: number, cols: number): boolean {
  return r >= 0 && r < rows && c >= 0 && c < cols;
}

/**
 * Greedy graph coloring over touching arrows using 5 vivid neon colors so
 * tangled neighboring thin parallel lines stay sharply separable.
 */
function assignContrastingColors(
  arrows: ArrowData[],
  rows: number,
  cols: number,
  rng: () => number,
  paletteSize = 5,
): void {
  const n = arrows.length;
  const grid = new Int32Array(rows * cols);
  grid.fill(-1);
  for (let i = 0; i < n; i += 1) {
    const cells = arrows[i].cells;
    for (let j = 0; j < cells.length; j += 1) {
      grid[cells[j].row * cols + cells[j].col] = i;
    }
  }

  const adj: Array<Map<number, number>> = Array.from({length: n}, () => new Map());
  const addEdge = (a: number, b: number, w: number) => {
    if (a === b || a < 0 || b < 0) return;
    adj[a].set(b, (adj[a].get(b) ?? 0) + w);
    adj[b].set(a, (adj[b].get(a) ?? 0) + w);
  };

  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const a = grid[r * cols + c];
      if (a < 0) continue;
      if (c + 1 < cols) addEdge(a, grid[r * cols + (c + 1)], 10);
      if (r + 1 < rows) addEdge(a, grid[(r + 1) * cols + c], 10);
      if (r + 1 < rows && c + 1 < cols) addEdge(a, grid[(r + 1) * cols + (c + 1)], 1);
      if (r + 1 < rows && c - 1 >= 0) addEdge(a, grid[(r + 1) * cols + (c - 1)], 1);
    }
  }

  const order = Array.from({length: n}, (_, i) => i);
  order.sort(
    (a, b) =>
      adj[b].size - adj[a].size ||
      arrows[b].cells.length - arrows[a].cells.length,
  );

  const colors = new Int8Array(n);
  colors.fill(-1);
  const globalUsage = new Float32Array(paletteSize);

  for (const idx of order) {
    const cost = new Float32Array(paletteSize);
    for (let ci = 0; ci < paletteSize; ci += 1) {
      cost[ci] = globalUsage[ci] * 0.3 + rng() * 0.16;
    }
    adj[idx].forEach((weight, neighbor) => {
      const nc = colors[neighbor];
      if (nc >= 0) {
        cost[nc] += weight >= 10 ? 1000 + weight : weight * 4.5;
      }
    });
    let best = 0;
    let bestCost = cost[0];
    for (let ci = 1; ci < paletteSize; ci += 1) {
      if (cost[ci] < bestCost) {
        bestCost = cost[ci];
        best = ci;
      }
    }
    colors[idx] = best;
    globalUsage[best] += 1;
    arrows[idx].colorIndex = best;
  }
}

export interface LevelSpec {
  band: LevelBand;
  rows: number;
  cols: number;
  targetArrows: number;
  minLen: number;
  maxLen: number;
  bendBias: number;
  desiredFill: number;
  moveSlack: number;
  candidates: number;
  maxStarts: number;
}

/**
 * Dense, high-resolution, slim-arrow labyrinth curve across all 1,000 levels.
 * Combines medium 4-7 cell interlocking hooks with long 8-16+ cell winding
 * serpentine arrows at 93%-98% cell occupancy and tiny starting free frontier:
 * - Level 1:        11x14 (154 cells) -> ~26-36 slim winding arrows
 * - Levels 2-100:   11x14 -> 14x18 (252 cells) -> ~42-62 arrows
 * - Levels 101-300: 14x18 -> 17x22 (374 cells) -> ~60-88 arrows
 * - Levels 301-600: 17x22 -> 20x25 (500 cells) -> ~80-116 arrows
 * - Levels 601-1000: 20x25 -> 24x30 (720 cells) -> ~108-158+ arrows
 */
export function getLevelSpec(levelId: number): LevelSpec {
  const id = Math.max(1, Math.min(TOTAL_LEVELS, Math.floor(levelId)));

  let band: LevelBand;
  let cols: number;
  let rows: number;
  let minLen: number;
  let maxLen: number;
  let bendBias: number;
  let desiredFill: number;
  let moveSlack: number;
  let candidates: number;
  let maxStarts: number;
  let avgLenTarget: number;

  if (id === 1) {
    band = 'Tangle Intro';
    cols = 11;
    rows = 14;
    minLen = 3;
    maxLen = 11;
    bendBias = 2.25;
    desiredFill = 0.945;
    moveSlack = 4;
    candidates = 6;
    maxStarts = 30;
    avgLenTarget = 4.6;
  } else if (id <= 100) {
    const t = (id - 2) / 98;
    band = id <= 40 ? 'Tangle Intro' : 'Dense Weave';
    cols = Math.round(11 + t * 3); // 11 -> 14
    rows = Math.round(14 + t * 4); // 14 -> 18
    minLen = 3;
    maxLen = Math.round(11 + t * 3); // 11 -> 14
    bendBias = 2.3 + t * 0.35;
    desiredFill = 0.945 + t * 0.02; // 94.5% -> 96.5%
    moveSlack = id <= 50 ? 4 : 3;
    candidates = 5;
    maxStarts = 28;
    avgLenTarget = 4.65 + t * 0.25;
  } else if (id <= 300) {
    const t = (id - 101) / 199;
    band = id <= 200 ? 'Dense Weave' : 'Deep Labyrinth';
    cols = Math.round(14 + t * 3); // 14 -> 17
    rows = Math.round(18 + t * 4); // 18 -> 22
    minLen = 3;
    maxLen = Math.round(13 + t * 3); // 13 -> 16
    bendBias = 2.6 + t * 0.3;
    desiredFill = 0.955 + t * 0.015; // 95.5% -> 97.0%
    moveSlack = 3;
    candidates = 4;
    maxStarts = 24;
    avgLenTarget = 4.85 + t * 0.2;
  } else if (id <= 600) {
    const t = (id - 301) / 299;
    band = id <= 450 ? 'Deep Labyrinth' : 'Expert Knot';
    cols = Math.round(17 + t * 3); // 17 -> 20
    rows = Math.round(22 + t * 3); // 22 -> 25
    minLen = 3;
    maxLen = Math.round(15 + t * 2); // 15 -> 17
    bendBias = 2.8 + t * 0.3;
    desiredFill = 0.96 + t * 0.015; // 96.0% -> 97.5%
    moveSlack = 2;
    candidates = 3;
    maxStarts = 22;
    avgLenTarget = 4.95 + t * 0.2;
  } else {
    const t = (id - 601) / 399;
    band = id <= 800 ? 'Master Conduit' : 'Grandmaster Marathon';
    cols = Math.round(20 + t * 4); // 20 -> 24
    rows = Math.round(25 + t * 5); // 25 -> 30
    minLen = 3;
    maxLen = Math.round(16 + t * 2); // 16 -> 18
    bendBias = 2.95 + t * 0.35;
    desiredFill = 0.965 + t * 0.015; // 96.5% -> 98.0%
    moveSlack = 2;
    candidates = 3;
    maxStarts = 20;
    avgLenTarget = 5.1 + t * 0.25;
  }

  const totalCells = rows * cols;
  const targetArrows = Math.max(
    26,
    Math.round((totalCells * desiredFill) / avgLenTarget),
  );

  return {
    band,
    rows,
    cols,
    targetArrows,
    minLen,
    maxLen,
    bendBias,
    desiredFill,
    moveSlack: Math.max(2, moveSlack),
    candidates,
    maxStarts,
  };
}

/**
 * Deterministic fair move budget helper (never less than arrowCount + 2).
 */
export function computeMoveLimit(arrowCount: number, slack: number): number {
  return arrowCount + Math.max(2, Math.floor(slack));
}

function rayLengthInside(
  r: number,
  c: number,
  dir: Direction,
  rows: number,
  cols: number,
): number {
  if (dir === 'N') return r;
  if (dir === 'S') return rows - 1 - r;
  if (dir === 'W') return c;
  return cols - 1 - c;
}

/**
 * Checks whether a candidate step creates an isolated 0-free-neighbor pocket
 * among its adjacent empty cells (prevents leaving unfillable 1-cell holes!).
 */
function countNewIsolatedNeighbors(
  r: number,
  c: number,
  rows: number,
  cols: number,
  occ: Uint8Array,
  stamp: Uint8Array,
): number {
  let isolated = 0;
  for (let d = 0; d < 4; d += 1) {
    const nr = r + DIR_DELTAS[ALL_DIRS[d]].dr;
    const nc = c + DIR_DELTAS[ALL_DIRS[d]].dc;
    if (!isInside(nr, nc, rows, cols)) continue;
    const nIdx = nr * cols + nc;
    if (occ[nIdx] || stamp[nIdx]) continue;
    let open = 0;
    if (nr > 0 && !occ[(nr - 1) * cols + nc] && !stamp[(nr - 1) * cols + nc]) open += 1;
    if (nr + 1 < rows && !occ[(nr + 1) * cols + nc] && !stamp[(nr + 1) * cols + nc]) open += 1;
    if (nc > 0 && !occ[nr * cols + (nc - 1)] && !stamp[nr * cols + (nc - 1)]) open += 1;
    if (nc + 1 < cols && !occ[nr * cols + (nc + 1)] && !stamp[nr * cols + (nc + 1)]) open += 1;
    if (open === 0) isolated += 1;
  }
  return isolated;
}

/**
 * Fast O(1) per-cell Tail Extension Absorption Pass!
 *
 * Theorem: Given `placed` in reverse-peeling order (`placed[m-1]` exits FIRST,
 * `placed[0]` exits LAST), let `exitRank[i] = (m - 1 - i)` be arrow `i`'s exit
 * order position (0 = exits first). Let `minRayRank[cell]` be the minimum
 * `exitRank` among ALL arrows whose straight exit ray passes through `cell`.
 * Extending arrow `i`'s tail into empty cell `x` keeps the entire topological
 * exit order 100% VALID if `exitRank[i] < minRayRank[x]` (this strictly
 * prevents both cycles AND self-blocking!).
 */
function extendTailsIntoEmptyPockets(
  placed: Array<{cells: GridCell[]; dir: Direction}>,
  rows: number,
  cols: number,
  occInt: Int32Array,
  maxSnakeLen: number,
  rng: () => number,
): number {
  const m = placed.length;
  if (m === 0) return 0;
  const totalCells = rows * cols;
  const INF = 0x3fffffff;
  const minRayRank = new Int32Array(totalCells);
  minRayRank.fill(INF);

  // Build ray rank map once (O(N * D))
  for (let pi = 0; pi < m; pi += 1) {
    const rank = m - 1 - pi;
    const p = placed[pi];
    const head = p.cells[p.cells.length - 1];
    const {dr, dc} = DIR_DELTAS[p.dir];
    let r = head.row + dr;
    let c = head.col + dc;
    while (r >= 0 && r < rows && c >= 0 && c < cols) {
      const idx = r * cols + c;
      if (rank < minRayRank[idx]) minRayRank[idx] = rank;
      r += dr;
      c += dc;
    }
  }

  let absorbed = 0;
  let improved = true;
  let passes = 0;

  // Shorter arrows get first priority to grow into long multi-bend serpents!
  const order = Array.from({length: m}, (_, i) => i);

  while (improved && passes < 6) {
    improved = false;
    passes += 1;

    order.sort(
      (a, b) =>
        placed[a].cells.length - placed[b].cells.length ||
        b - a,
    );

    for (let oi = 0; oi < order.length; oi += 1) {
      const pi = order[oi];
      const rank = m - 1 - pi;
      const p = placed[pi];
      while (p.cells.length < maxSnakeLen) {
        const tail = p.cells[0];
        const prevDir =
          p.cells.length >= 2
            ? deltaToDir(
                p.cells[0].row - p.cells[1].row,
                p.cells[0].col - p.cells[1].col,
              )
            : OPPOSITE_DIR[p.dir];

        let bestIdx = -1;
        let bestR = -1;
        let bestC = -1;
        let bestScore = -1e9;

        for (let di = 0; di < 4; di += 1) {
          const d = ALL_DIRS[di];
          const nr = tail.row + DIR_DELTAS[d].dr;
          const nc = tail.col + DIR_DELTAS[d].dc;
          if (!isInside(nr, nc, rows, cols)) continue;
          const nIdx = nr * cols + nc;
          if (occInt[nIdx] !== -1) continue;
          // O(1) guaranteed acyclic & non-self-blocking check!
          if (rank >= minRayRank[nIdx]) continue;

          // Score strongly for: turning (90° bends), blocking earlier rays, hugging walls
          const isTurn = d !== prevDir;
          let adj = 0;
          if (nr > 0 && occInt[(nr - 1) * cols + nc] !== -1) adj += 1;
          if (nr + 1 < rows && occInt[(nr + 1) * cols + nc] !== -1) adj += 1;
          if (nc > 0 && occInt[nr * cols + (nc - 1)] !== -1) adj += 1;
          if (nc + 1 < cols && occInt[nr * cols + (nc + 1)] !== -1) adj += 1;

          const blocksRayBonus = minRayRank[nIdx] < INF ? 2.4 : 0;
          const shortBoost = p.cells.length < 5 ? 1.5 : 0;
          const score =
            (isTurn ? 2.1 : 0.4) +
            adj * 0.9 +
            blocksRayBonus +
            shortBoost +
            rng() * 0.5;

          if (score > bestScore) {
            bestScore = score;
            bestIdx = nIdx;
            bestR = nr;
            bestC = nc;
          }
        }

        if (bestIdx < 0) break;
        occInt[bestIdx] = pi;
        p.cells.unshift({row: bestR, col: bestC});
        absorbed += 1;
        improved = true;
      }
    }
  }

  return absorbed;
}

/**
 * Aggressively eliminates 2-cell and 3-cell stubs by attempting to absorb
 * their cells onto the tail of an orthogonally touching neighbor snake.
 * Every accepted merge is strictly verified against `analyzeForwardPeeling`
 * to guarantee 100% solvability!
 */
function absorbShortStubsIntoNeighbors(
  arrows: ArrowData[],
  rows: number,
  cols: number,
  maxSnakeLen: number,
): ArrowData[] {
  let list = arrows;
  // Eliminate tiny trivial 2-cell dots cleanly while preserving rich medium 3-7 cell hooks!
  const maxMerges = Math.min(26, Math.floor(list.length * 0.25));
  let mergesDone = 0;

  // Build quick occupancy lookup
  const occ = new Int32Array(rows * cols);

  for (let pass = 0; pass < 2 && mergesDone < maxMerges; pass += 1) {
    occ.fill(-1);
    for (let i = 0; i < list.length; i += 1) {
      const cells = list[i].cells;
      for (let j = 0; j < cells.length; j += 1) {
        occ[cells[j].row * cols + cells[j].col] = i;
      }
    }

    let mergedAny = false;
    for (let si = list.length - 1; si >= 0 && mergesDone < maxMerges; si -= 1) {
      const stub = list[si];
      if (!stub || stub.cells.length !== 2) continue;

      // Try attaching 2-cell dot (in either forward or reversed cell order) to a neighbor's tail!
      const stubEndA = stub.cells[0];
      const stubEndB = stub.cells[stub.cells.length - 1];
      const candidates: Array<{hostIdx: number; reversedStub: boolean}> = [];

      const checkAdj = (pt: GridCell, reversedStub: boolean) => {
        for (let di = 0; di < 4; di += 1) {
          const d = DIR_DELTAS[ALL_DIRS[di]];
          const nr = pt.row + d.dr;
          const nc = pt.col + d.dc;
          if (!isInside(nr, nc, rows, cols)) continue;
          const ni = occ[nr * cols + nc];
          if (ni < 0 || ni === si) continue;
          const host = list[ni];
          if (!host || host.cells.length + stub.cells.length > maxSnakeLen) continue;
          const hostTail = host.cells[0];
          if (hostTail.row === nr && hostTail.col === nc) {
            candidates.push({hostIdx: ni, reversedStub});
          }
        }
      };

      checkAdj(stubEndB, false);
      checkAdj(stubEndA, true);

      let accepted = false;
      for (let ci = 0; ci < candidates.length; ci += 1) {
        const {hostIdx, reversedStub} = candidates[ci];
        const host = list[hostIdx];
        const addedCells = reversedStub
          ? [...stub.cells].reverse()
          : [...stub.cells];
        const prevHostCells = host.cells;
        host.cells = [...addedCells, ...prevHostCells];
        const trial = list.filter((_, idx) => idx !== si);
        if (analyzeForwardPeeling(trial, rows, cols).solvable) {
          list = trial;
          mergesDone += 1;
          mergedAny = true;
          accepted = true;
          // Refresh occ since indices shifted
          occ.fill(-1);
          for (let i = 0; i < list.length; i += 1) {
            const cells = list[i].cells;
            for (let j = 0; j < cells.length; j += 1) {
              occ[cells[j].row * cols + cells[j].col] = i;
            }
          }
          break;
        }
        // Revert
        host.cells = prevHostCells;
      }
      if (accepted) continue;
    }

    if (!mergedAny) break;
  }

  return list;
}

/**
 * High-speed deterministic reverse-peeling serpentine polyline packer using
 * flat typed arrays. Engineered for razor-thin, LONG (5-22+ cells), multi-bend
 * interlocking snakes filling 94%-98% of boards up to 22x28 with deep wave
 * depth and a tight starting free frontier!
 */
function buildSingleCandidate(
  spec: LevelSpec,
  seed: number,
): {
  arrows: ArrowData[];
  stats: PeelingStats;
  fillRatio: number;
  avgLen: number;
  avgBends: number;
  score: number;
} {
  const {
    rows,
    cols,
    targetArrows,
    minLen,
    maxLen,
    bendBias,
    desiredFill,
    maxStarts,
  } = spec;
  const totalCells = rows * cols;
  const rng = createRng(seed);

  const occ = new Uint8Array(totalCells);
  const rayHeat = new Uint8Array(totalCells);
  const stamp = new Uint8Array(totalCells);
  const placed: Array<{cells: GridCell[]; dir: Direction}> = [];
  let filled = 0;

  const isRayClear = (tipR: number, tipC: number, dir: Direction): boolean => {
    const {dr, dc} = DIR_DELTAS[dir];
    let r = tipR + dr;
    let c = tipC + dc;
    while (r >= 0 && r < rows && c >= 0 && c < cols) {
      if (occ[r * cols + c]) return false;
      r += dr;
      c += dc;
    }
    return true;
  };

  const centerR = (rows - 1) / 2;
  const centerC = (cols - 1) / 2;
  const maxCenterDist = Math.hypot(centerR, centerC) || 1;
  const maxRayPossible = Math.max(rows, cols);

  const tryPlaceOne = (
    prefMin: number,
    prefMax: number,
    interiorBias: number,
    startCap: number,
  ): boolean => {
    const free: Array<{idx: number; r: number; c: number; prio: number}> = [];
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        const idx = r * cols + c;
        if (occ[idx]) continue;
        const distNorm = Math.hypot(r - centerR, c - centerC) / maxCenterDist;
        const heat = Math.min(6, rayHeat[idx]);
        // Strongly prioritize interior tips early (long internal rays!) and
        // high-heat blocking cells later (deep wave chains + tiny free frontier!)
        const prio =
          interiorBias * (1 - distNorm) * 2.1 +
          (1 - interiorBias * 0.6) * heat * 0.72 +
          rng() * 1.15;
        free.push({idx, r, c, prio});
      }
    }
    if (free.length < Math.min(2, prefMin)) return false;

    free.sort((a, b) => b.prio - a.prio);
    const limit = Math.min(free.length, startCap);

    for (let si = 0; si < limit; si += 1) {
      const tip = free[si];

      // Evaluate clear exit directions ordered by LONG internal ray length
      // (avoiding perimeter 0-length rays that become permanently free on move 1!)
      const validDirs: Array<{dir: Direction; score: number}> = [];
      for (let di = 0; di < 4; di += 1) {
        const dir = ALL_DIRS[di];
        if (!isRayClear(tip.r, tip.c, dir)) continue;
        const backD = DIR_DELTAS[OPPOSITE_DIR[dir]];
        const pr = tip.r + backD.dr;
        const pc = tip.c + backD.dc;
        if (!isInside(pr, pc, rows, cols) || occ[pr * cols + pc]) continue;
        const rayLen = rayLengthInside(tip.r, tip.c, dir, rows, cols);
        // Strongly prefer directions with substantial internal ray length (tiny initial free frontier!)
        const edgePenalty = rayLen === 0 ? -2.2 : rayLen === 1 ? -0.9 : 0;
        const score = (rayLen / maxRayPossible) * 3.8 + edgePenalty + rng() * 0.9;
        validDirs.push({dir, score});
      }
      if (validDirs.length === 0) continue;
      validDirs.sort((a, b) => b.score - a.score);

      for (let vi = 0; vi < validDirs.length; vi += 1) {
        const exitDir = validDirs[vi].dir;
        const backD = DIR_DELTAS[OPPOSITE_DIR[exitDir]];
        const pr = tip.r + backD.dr;
        const pc = tip.c + backD.dc;
        const pIdx = pr * cols + pc;

        stamp[tip.idx] = 2;
        stamp[pIdx] = 1;
        const rayIdxs: number[] = [];
        {
          const {dr, dc} = DIR_DELTAS[exitDir];
          let rr = tip.r + dr;
          let cc = tip.c + dc;
          while (rr >= 0 && rr < rows && cc >= 0 && cc < cols) {
            const ri = rr * cols + cc;
            stamp[ri] = 3;
            rayIdxs.push(ri);
            rr += dr;
            cc += dc;
          }
        }

        // Deliberate interlocking tapestry: ~62% medium 4-7 cell multi-bend hooks
        // (high arrow count & locked junctions) + ~38% long 8-16+ cell winding serpents!
        let targetLen: number;
        if (prefMax >= 9 && rng() < 0.62) {
          const hookMin = Math.max(prefMin, 4);
          const hookMax = Math.min(prefMax, 7);
          targetLen = hookMin + Math.floor(rng() * (hookMax - hookMin + 1));
        } else {
          const serpMin = Math.min(prefMax, Math.max(prefMin, 8));
          const span = Math.max(0, prefMax - serpMin);
          targetLen = serpMin + Math.floor(Math.pow(rng(), 0.85) * (span + 1));
        }

        const revPath: GridCell[] = [
          {row: tip.r, col: tip.c},
          {row: pr, col: pc},
        ];
        const pathIdxs: number[] = [tip.idx, pIdx];

        let curDir: Direction = OPPOSITE_DIR[exitDir];
        let straightRun = 1;

        while (revPath.length < targetLen) {
          const cur = revPath[revPath.length - 1];
          let bestR = -1;
          let bestC = -1;
          let bestIdx = -1;
          let bestDir: Direction = curDir;
          let bestScore = -1e9;

          for (let nd = 0; nd < 4; nd += 1) {
            const d = ALL_DIRS[nd];
            const {dr, dc} = DIR_DELTAS[d];
            const nr = cur.row + dr;
            const nc = cur.col + dc;
            if (!isInside(nr, nc, rows, cols)) continue;
            const nIdx = nr * cols + nc;
            if (occ[nIdx] || stamp[nIdx]) continue;

            // Count occupied neighbors (board wall OR existing arrow OR self!)
            // Packing parallel switchbacks tightly next to walls & self!
            let adjOcc = 0;
            let selfAdj = 0;
            const dirsN = [
              [-1, 0],
              [1, 0],
              [0, -1],
              [0, 1],
            ];
            for (let k = 0; k < 4; k += 1) {
              const rr = nr + dirsN[k][0];
              const cc = nc + dirsN[k][1];
              if (!isInside(rr, cc, rows, cols)) {
                adjOcc += 0.5;
              } else {
                const idxN = rr * cols + cc;
                if (occ[idxN]) adjOcc += 1;
                else if (stamp[idxN] === 1 || stamp[idxN] === 2) {
                  selfAdj += 1;
                  adjOcc += 1;
                }
              }
            }

            // Switchback/U-turn/S-bend bonus: sharply favor 90° turns, especially
            // after 1-2 straight cells or when folding back alongside self/neighbor!
            const isTurn = d !== curDir;
            const turnScore = isTurn
              ? bendBias * (straightRun >= 2 ? 2.1 : 1.45)
              : straightRun >= 3
                ? -0.75
                : straightRun < 2
                  ? 0.45
                  : -0.1;

            // Anti-isolation Warnsdorff penalty so snakes don't leave unfillable 1-cell holes
            const isoPenalty =
              countNewIsolatedNeighbors(nr, nc, rows, cols, occ, stamp) * 2.8;

            // High reward for weaving directly across earlier arrows' exit rays!
            const blockBonus = Math.min(6, rayHeat[nIdx]) * 1.95;

            // Gentle bonus for hugging parallel corridors (including tight self switchbacks!)
            const parallelBonus = adjOcc * 1.05 + (selfAdj >= 2 ? 1.1 : 0);

            const score =
              turnScore +
              blockBonus +
              parallelBonus -
              isoPenalty +
              rng() * 0.72;

            if (score > bestScore) {
              bestScore = score;
              bestR = nr;
              bestC = nc;
              bestIdx = nIdx;
              bestDir = d;
            }
          }

          if (bestIdx < 0) break;
          stamp[bestIdx] = 1;
          pathIdxs.push(bestIdx);
          revPath.push({row: bestR, col: bestC});
          straightRun = bestDir === curDir ? straightRun + 1 : 1;
          curDir = bestDir;
        }

        for (const pi of pathIdxs) stamp[pi] = 0;
        for (const ri of rayIdxs) stamp[ri] = 0;

        if (revPath.length < prefMin) continue;

        for (const pi of pathIdxs) {
          occ[pi] = 1;
          filled += 1;
        }
        for (const ri of rayIdxs) {
          if (rayHeat[ri] < 250) rayHeat[ri] += 1;
        }

        placed.push({
          cells: revPath.reverse(),
          dir: exitDir,
        });
        return true;
      }
    }
    return false;
  };

  // Phase 1: Pack tightly interlocking medium hooks + long winding multi-bend serpents
  let attempts = 0;
  const maxAttempts = targetArrows * 2 + 28;
  while (placed.length < targetArrows && attempts < maxAttempts) {
    attempts += 1;
    const progress = placed.length / Math.max(1, targetArrows);
    const interiorBias = Math.max(0.08, 1 - progress * 1.15);
    const pMin = progress > 0.72 ? 3 : Math.max(3, minLen);
    if (!tryPlaceOne(pMin, maxLen, interiorBias, maxStarts)) break;
  }

  // Phase 2: Keep filling remaining corridors with medium interlocking arrows (3-8 cells)
  const targetCells = Math.floor(totalCells * desiredFill);
  let p2Attempts = 0;
  const p2Cap = Math.max(48, Math.floor(totalCells * 0.38));
  while (filled < targetCells && p2Attempts < p2Cap) {
    p2Attempts += 1;
    if (!tryPlaceOne(3, Math.max(8, Math.floor(maxLen * 0.65)), 0.14, maxStarts + 14)) {
      break;
    }
  }

  // Phase 3: O(1) Tail-Extension Absorption Pass BEFORE placing tiny stubs!
  // Keeps existing arrows dense & winding while strictly guaranteeing valid exit order.
  const occInt = new Int32Array(totalCells);
  occInt.fill(-1);
  for (let pi = 0; pi < placed.length; pi += 1) {
    const cells = placed[pi].cells;
    for (let j = 0; j < cells.length; j += 1) {
      occInt[cells[j].row * cols + cells[j].col] = pi;
    }
  }
  const extendedA = extendTailsIntoEmptyPockets(
    placed,
    rows,
    cols,
    occInt,
    maxLen + 4,
    rng,
  );
  filled += extendedA;
  if (extendedA > 0) {
    for (let i = 0; i < totalCells; i += 1) {
      occ[i] = occInt[i] !== -1 ? 1 : 0;
    }
  }

  // Phase 4: Fill any leftover multi-cell pockets (3-6 cells)
  let p3Attempts = 0;
  const p3Cap = Math.max(48, Math.floor(totalCells * 0.4));
  while (filled < targetCells && p3Attempts < p3Cap) {
    p3Attempts += 1;
    if (!tryPlaceOne(3, 6, 0.06, Math.min(84, maxStarts + 28))) break;
  }

  // Final tail-extension sweep to claim remaining 1-cell pockets cleanly!
  occInt.fill(-1);
  for (let pi = 0; pi < placed.length; pi += 1) {
    const cells = placed[pi].cells;
    for (let j = 0; j < cells.length; j += 1) {
      occInt[cells[j].row * cols + cells[j].col] = pi;
    }
  }
  const extendedB = extendTailsIntoEmptyPockets(
    placed,
    rows,
    cols,
    occInt,
    maxLen + 5,
    rng,
  );
  filled += extendedB;
  if (extendedB > 0) {
    for (let i = 0; i < totalCells; i += 1) {
      occ[i] = occInt[i] !== -1 ? 1 : 0;
    }
  }

  // Fill remaining tight 2-cell pockets cleanly so boards stay >= 93%-98% packed edge-to-edge!
  const minFillBeforeFallback = Math.max(0.93, desiredFill - 0.025);
  if (filled / totalCells < minFillBeforeFallback) {
    let p4Attempts = 0;
    const p4Cap = Math.max(48, Math.floor(totalCells * 0.4));
    while (filled < targetCells && p4Attempts < p4Cap) {
      p4Attempts += 1;
      if (!tryPlaceOne(2, 4, 0, Math.min(96, maxStarts + 40))) break;
    }
  }

  const ordered = placed.reverse();
  let arrows: ArrowData[] = ordered.map((p, idx) => {
    const head = p.cells[p.cells.length - 1];
    return {
      id: `a${idx + 1}`,
      cells: p.cells,
      row: head.row,
      col: head.col,
      visibleDir: p.dir,
      colorIndex: idx % 5,
      kind: 'true',
    };
  });

  // Aggressively absorb leftover 2-cell / 3-cell stubs into touching neighbor tails
  arrows = absorbShortStubsIntoNeighbors(arrows, rows, cols, maxLen + 5);

  // Re-index cleanly after merges
  arrows = arrows.map((a, idx) => {
    const head = a.cells[a.cells.length - 1];
    return {
      ...a,
      id: `a${idx + 1}`,
      row: head.row,
      col: head.col,
    };
  });

  assignContrastingColors(arrows, rows, cols, rng, 5);

  const stats = analyzeForwardPeeling(arrows, rows, cols);

  let usedCells = 0;
  let totalTurns = 0;
  let stubs2 = 0;
  let stubs3 = 0;
  let longSnakes = 0;
  for (const a of arrows) {
    const len = a.cells.length;
    usedCells += len;
    if (len <= 2) stubs2 += 1;
    else if (len === 3) stubs3 += 1;
    if (len >= 8) longSnakes += 1;
    for (let i = 2; i < len; i += 1) {
      const d1 = deltaToDir(
        a.cells[i - 1].row - a.cells[i - 2].row,
        a.cells[i - 1].col - a.cells[i - 2].col,
      );
      const d2 = deltaToDir(
        a.cells[i].row - a.cells[i - 1].row,
        a.cells[i].col - a.cells[i - 1].col,
      );
      if (d1 !== d2) totalTurns += 1;
    }
  }

  const fillRatio = usedCells / totalCells;
  const avgLen = arrows.length > 0 ? usedCells / arrows.length : 0;
  const avgBends = arrows.length > 0 ? totalTurns / arrows.length : 0;

  // Aggressively optimize for: edge-to-edge fill (>= 93-98%), deep sequential
  // wave count, tiny starting free frontier (aim 2-5 free even on 80-140 arrow boards!),
  // high bend density, balanced mix of medium hooks + long serpents, and zero 2-cell dots!
  const frontierBonus =
    stats.initialFree >= 2 && stats.initialFree <= 5 ? 95 : 0;
  const extraFreePenalty =
    stats.initialFree * 22 + Math.max(0, stats.initialFree - 5) * 48;
  const countDeltaPenalty = Math.abs(arrows.length - targetArrows) * 1.4;

  const score = stats.solvable
    ? fillRatio * 320 +
      stats.waves * 42 +
      avgBends * 34 +
      longSnakes * 2.5 +
      frontierBonus -
      extraFreePenalty -
      countDeltaPenalty -
      stubs2 * 26 -
      stubs3 * 2.5
    : -1e9;

  return {arrows, stats, fillRatio, avgLen, avgBends, score};
}

function buildOptimizedLevel(
  id: number,
  name: string,
  spec: LevelSpec,
  baseSeed: number,
  teachingTip?: string,
  dateKey?: string,
): LevelDef {
  let best: ReturnType<typeof buildSingleCandidate> | null = null;
  const numTrials = Math.max(1, spec.candidates);

  for (let k = 0; k < numTrials; k += 1) {
    const cand = buildSingleCandidate(spec, baseSeed + k * 7919);
    if (!cand.stats.solvable) continue;
    if (!best || cand.score > best.score) {
      best = cand;
    }
  }

  let retry = 0;
  while ((!best || best.arrows.length === 0) && retry < 8) {
    retry += 1;
    const cand = buildSingleCandidate(
      {
        ...spec,
        minLen: Math.max(2, spec.minLen - Math.floor(retry / 2)),
        desiredFill: Math.max(0.84, spec.desiredFill - retry * 0.025),
      },
      baseSeed + 99991 + retry * 13331,
    );
    if (cand.stats.solvable && cand.arrows.length > 0) {
      best = cand;
    }
  }

  const finalArrows = best?.arrows ?? [];
  const finalStats = best?.stats ?? {
    solvable: true,
    waves: 0,
    initialFree: 0,
    solution: [],
  };

  return {
    id,
    name,
    band: spec.band,
    rows: spec.rows,
    cols: spec.cols,
    gridSize: Math.max(spec.rows, spec.cols),
    arrows: finalArrows,
    moveLimit: computeMoveLimit(finalArrows.length, spec.moveSlack),
    goldenPath: finalStats.solution,
    peelWaves: finalStats.waves,
    initialFreeCount: finalStats.initialFree,
    fillRatio: best?.fillRatio ?? 0,
    teachingTip,
    dateKey,
  };
}

const NAME_ADJECTIVES = [
  'Neon',
  'Tangled',
  'Tight',
  'Deep',
  'Woven',
  'Twisted',
  'Dense',
  'Coiled',
  'Nested',
  'Knotted',
  'Slate',
  'Carbon',
  'Braided',
  'Spiral',
  'Silent',
  'Iron',
  'Sharp',
  'Locked',
  'Prism',
  'Grand',
];

const NAME_NOUNS = [
  'Conduit',
  'Weave',
  'Circuit',
  'Labyrinth',
  'Knot',
  'Corridor',
  'Coil',
  'Lattice',
  'Channels',
  'Bends',
  'Loop',
  'Cascade',
  'Vault',
  'Switchback',
  'Grid',
  'Weft',
  'Mesh',
  'Maze',
  'Run',
  'Web',
];

function getLevelName(id: number): string {
  if (id === 1) return 'First Untangle';
  if (id === 2) return 'Clean Channels';
  if (id === 3) return 'Tight Corners';
  if (id === 1000) return 'Apex Labyrinth';
  const a = NAME_ADJECTIVES[(id * 7 + 3) % NAME_ADJECTIVES.length];
  const n = NAME_NOUNS[(id * 11 + 5) % NAME_NOUNS.length];
  return `${a} ${n}`;
}

function getTeachingTipKey(id: number): string | undefined {
  if (id === 1) return 'tipLevel1';
  if (id === 2) return 'tipLevel2';
  if (id === 11) return 'tipLevel11';
  return undefined;
}

// Lazy on-demand memoization cache keyed by GENERATOR_VERSION so stale short-arrow levels never stick!
const LEVEL_CACHE = new Map<string, LevelDef>();

export function getLevelById(id: number): LevelDef {
  const clamped = Math.max(1, Math.min(TOTAL_LEVELS, Math.floor(id)));
  const cacheKey = `${GENERATOR_VERSION}_${clamped}`;
  const cached = LEVEL_CACHE.get(cacheKey);
  if (cached) return cached;

  const spec = getLevelSpec(clamped);
  const seed =
    (Math.imul(clamped, 2654435761) ^ hashString(GENERATOR_VERSION)) >>> 0;
  const lvl = buildOptimizedLevel(
    clamped,
    getLevelName(clamped),
    spec,
    seed,
    getTeachingTipKey(clamped),
  );
  LEVEL_CACHE.set(cacheKey, lvl);
  return lvl;
}

export function getTodayDateKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

const DAILY_CACHE = new Map<string, LevelDef>();

export function getDailyChallengeLevel(date = new Date()): LevelDef {
  const dateKey = getTodayDateKey(date);
  const cacheKey = `${GENERATOR_VERSION}_${dateKey}`;
  const cached = DAILY_CACHE.get(cacheKey);
  if (cached) return cached;

  const seed = hashString(`arrow_chaos_${GENERATOR_VERSION}_daily_${dateKey}`);
  const cols = 16 + (seed % 3); // 16..18
  const rows = 20 + (seed % 4); // 20..23
  const spec: LevelSpec = {
    band: 'Daily',
    rows,
    cols,
    targetArrows: Math.round((rows * cols * 0.96) / 4.95),
    minLen: 3,
    maxLen: 16,
    bendBias: 2.8,
    desiredFill: 0.96,
    moveSlack: 3,
    candidates: 4,
    maxStarts: 22,
  };
  const lvl = buildOptimizedLevel(
    0,
    `Daily · ${dateKey}`,
    spec,
    seed,
    'tipDaily',
    dateKey,
  );
  DAILY_CACHE.set(cacheKey, lvl);
  return lvl;
}

/**
 * Fast representative solver verification across the 1..1000 escalation curve
 * so opening Settings stays instant with zero UI stall.
 */
export function verifySampleLevels(): {passed: number; total: number} {
  const ids = [
    1, 5, 10, 25, 50, 100, 150, 200, 300, 400, 500, 600, 700, 800, 900, 950,
    990, 1000,
  ];
  let passed = 0;
  for (const id of ids) {
    const lvl = getLevelById(id);
    if (
      lvl.arrows.length > 0 &&
      analyzeForwardPeeling(lvl.arrows, lvl.rows, lvl.cols).solvable
    ) {
      passed += 1;
    }
  }
  return {passed, total: ids.length};
}

/**
 * Full verification API (available for offline tests / QA sweeps).
 */
export function verifyAllLevels(): {passed: number; total: number} {
  let passed = 0;
  for (let id = 1; id <= TOTAL_LEVELS; id += 1) {
    const lvl = getLevelById(id);
    if (
      lvl.arrows.length > 0 &&
      analyzeForwardPeeling(lvl.arrows, lvl.rows, lvl.cols).solvable
    ) {
      passed += 1;
    }
  }
  return {passed, total: TOTAL_LEVELS};
}
