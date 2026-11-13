import { difficultyForDate, weekdayName } from './difficulty';
import { isRealizableStencil } from './flood';
import {
  cellAt,
  cloneBeach,
  idx,
  inBounds,
  isDateString,
  makeBeach,
  neighbors4,
  stencilFromPoints,
  touchesSea,
  weekdayIndex,
} from './grid';
import { rngFromSeed, rngInt, rngPick, rngRange, rngShuffle, type Rng } from './prng';
import { SHAPE_TEMPLATES } from './shapes';
import { certifyPuzzle } from './solver';
import type {
  Beach,
  DifficultyConfig,
  GenerateOptions,
  Point,
  Puzzle,
  Stencil,
} from './types';

const ENGINE_SEED_PREFIX = 'tidemark:v1:';
const MAX_ATTEMPTS = 120;

function seedFor(date: string, attempt: number, lane: string): Rng {
  return rngFromSeed(`${ENGINE_SEED_PREFIX}${date}:${lane}:${attempt}`);
}

function isHeritage(heritage: readonly Point[], x: number, y: number): boolean {
  return heritage.some((p) => p.x === x && p.y === y);
}

function placeRocks(
  rng: Rng,
  width: number,
  height: number,
  count: number,
  heritage: readonly Point[],
  forbidden: readonly Point[]
): Point[] {
  const rocks: Point[] = [];
  const taken = (x: number, y: number) =>
    isHeritage(heritage, x, y) ||
    rocks.some((p) => p.x === x && p.y === y) ||
    forbidden.some((p) => p.x === x && p.y === y);

  for (const point of heritage) {
    if (inBounds(point.x, point.y, width, height)) {
      rocks.push({ x: point.x, y: point.y });
    }
  }

  const candidates: Point[] = [];
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (!taken(x, y)) {
        candidates.push({ x, y });
      }
    }
  }
  rngShuffle(rng, candidates);
  for (const point of candidates) {
    if (rocks.length >= count + heritage.length) {
      break;
    }
    // Keep at least one free sea-edge cell so a shape can still reach the tide.
    if (touchesSea(point.y, height)) {
      const freeSea = Array.from({ length: width }, (_, x) => x).filter(
        (x) => !taken(x, height - 1) && x !== point.x
      );
      if (freeSea.length === 0) {
        continue;
      }
    }
    rocks.push(point);
  }
  return rocks;
}

function beachWithRocks(width: number, height: number, rocks: readonly Point[]): Beach {
  const rockSet = new Set(rocks.map((p) => `${p.x},${p.y}`));
  return makeBeach(width, height, (x, y) =>
    rockSet.has(`${x},${y}`)
      ? { kind: 'rock', height: 'high' }
      : { kind: 'sand', height: 'high' }
  );
}

function parseTemplate(rows: readonly string[], mirror: boolean): Point[] {
  const height = rows.length;
  const width = rows.reduce((max, row) => Math.max(max, row.length), 0);
  const points: Point[] = [];
  for (let y = 0; y < height; y += 1) {
    const row = rows[y] ?? '';
    for (let x = 0; x < width; x += 1) {
      const sourceX = mirror ? width - 1 - x : x;
      if (row[sourceX] === '#') {
        points.push({ x, y });
      }
    }
  }
  return points;
}

function placePoints(
  points: readonly Point[],
  width: number,
  height: number,
  offsetX: number,
  offsetY: number
): Point[] | undefined {
  const placed: Point[] = [];
  for (const point of points) {
    const x = point.x + offsetX;
    const y = point.y + offsetY;
    if (!inBounds(x, y, width, height)) {
      return undefined;
    }
    placed.push({ x, y });
  }
  return placed;
}

function alignToSea(points: readonly Point[], height: number): Point[] {
  const maxY = points.reduce((max, p) => Math.max(max, p.y), 0);
  const shift = height - 1 - maxY;
  return points.map((p) => ({ x: p.x, y: p.y + shift }));
}

function onRock(points: readonly Point[], rocks: readonly Point[]): boolean {
  const rockSet = new Set(rocks.map((p) => `${p.x},${p.y}`));
  return points.some((p) => rockSet.has(`${p.x},${p.y}`));
}

function tryTemplateShape(
  rng: Rng,
  width: number,
  height: number,
  rocks: readonly Point[],
  target: { min: number; max: number }
): Point[] | undefined {
  const templates = [...SHAPE_TEMPLATES];
  rngShuffle(rng, templates);
  const mirror = rng() < 0.5;
  for (const template of templates) {
    const raw = parseTemplate(template.rows, mirror);
    const aligned = alignToSea(raw, raw.reduce((max, p) => Math.max(max, p.y), 0) + 1);
    const shapeW = aligned.reduce((max, p) => Math.max(max, p.x), 0) + 1;
    const shapeH = aligned.reduce((max, p) => Math.max(max, p.y), 0) + 1;
    if (shapeW > width || shapeH > height) {
      continue;
    }
    const maxOffset = width - shapeW;
    const offsetX = rngInt(rng, 0, Math.max(0, maxOffset));
    const placed = placePoints(aligned, width, height, offsetX, height - shapeH);
    if (placed === undefined || onRock(placed, rocks)) {
      continue;
    }
    const grown = maybeGrow(rng, placed, width, height, rocks, target);
    const stencil = stencilFromPoints(grown, width, height);
    const beach = beachWithRocks(width, height, rocks);
    if (isRealizableStencil(beach, stencil).ok && grown.length >= target.min) {
      return grown;
    }
  }
  return undefined;
}

function maybeGrow(
  rng: Rng,
  seed: readonly Point[],
  width: number,
  height: number,
  rocks: readonly Point[],
  target: { min: number; max: number }
): Point[] {
  const shape = seed.map((p) => ({ x: p.x, y: p.y }));
  const inShape = (x: number, y: number) => shape.some((p) => p.x === x && p.y === y);
  const rockSet = new Set(rocks.map((p) => `${p.x},${p.y}`));
  const goal = rngInt(rng, Math.max(target.min, shape.length), target.max);
  let guard = 0;
  while (shape.length < goal && guard < 80) {
    guard += 1;
    const frontier: Point[] = [];
    for (const point of shape) {
      for (const next of neighbors4(point.x, point.y, width, height)) {
        if (!inShape(next.x, next.y) && !rockSet.has(`${next.x},${next.y}`)) {
          if (!frontier.some((p) => p.x === next.x && p.y === next.y)) {
            frontier.push(next);
          }
        }
      }
    }
    if (frontier.length === 0) {
      break;
    }
    // Prefer compact growth (more neighbours already in the shape) and inland reach.
    const weights = frontier.map((p) => {
      const n = neighbors4(p.x, p.y, width, height).filter((q) => inShape(q.x, q.y)).length;
      const inland = height - 1 - p.y;
      return 1 + n * 3 + inland;
    });
    const picked = weightedPick(rng, frontier, weights);
    if (picked) {
      shape.push(picked);
    }
  }
  return shape;
}

function weightedPick(rng: Rng, items: Point[], weights: number[]): Point | undefined {
  let total = 0;
  for (const weight of weights) {
    total += weight;
  }
  if (total <= 0 || items.length === 0) {
    return rngPick(rng, items);
  }
  let ticket = rng() * total;
  for (let i = 0; i < items.length; i += 1) {
    ticket -= weights[i] ?? 0;
    if (ticket <= 0) {
      return items[i];
    }
  }
  return items[items.length - 1];
}

function growOrganic(
  rng: Rng,
  width: number,
  height: number,
  rocks: readonly Point[],
  target: { min: number; max: number }
): Point[] | undefined {
  const rockSet = new Set(rocks.map((p) => `${p.x},${p.y}`));
  const seaStarts: Point[] = [];
  for (let x = 0; x < width; x += 1) {
    if (!rockSet.has(`${x},${height - 1}`)) {
      seaStarts.push({ x, y: height - 1 });
    }
  }
  const start = rngPick(rng, seaStarts);
  if (start === undefined) {
    return undefined;
  }
  const goal = rngRange(rng, target);
  const grown = maybeGrow(rng, [start], width, height, rocks, { min: goal, max: goal });
  if (grown.length < Math.min(target.min, 4)) {
    return undefined;
  }
  const stencil = stencilFromPoints(grown, width, height);
  const beach = beachWithRocks(width, height, rocks);
  if (!isRealizableStencil(beach, stencil).ok) {
    return undefined;
  }
  return grown;
}

function fallbackChannel(width: number, height: number, rocks: readonly Point[]): Point[] | undefined {
  const rockSet = new Set(rocks.map((p) => `${p.x},${p.y}`));
  for (let x = 0; x < width; x += 1) {
    const column: Point[] = [];
    let blocked = false;
    const length = Math.min(height, Math.max(3, Math.floor(height * 0.6)));
    for (let i = 0; i < length; i += 1) {
      const y = height - 1 - i;
      if (rockSet.has(`${x},${y}`)) {
        blocked = true;
        break;
      }
      column.push({ x, y });
    }
    if (!blocked && column.length >= 3) {
      return column;
    }
  }
  // Last-ditch: any single sea-edge cell.
  for (let x = 0; x < width; x += 1) {
    if (!rockSet.has(`${x},${height - 1}`)) {
      return [{ x, y: height - 1 }];
    }
  }
  return undefined;
}

function applyScramble(
  rng: Rng,
  beach: Beach,
  stencil: Stencil,
  fills: number,
  decoys: number,
  isolated: number
): Beach {
  const { width, height } = beach;
  const inStencil: Point[] = [];
  const frontier: Point[] = [];
  const far: Point[] = [];

  const isStencil = (x: number, y: number) => stencil.wet[idx(x, y, width)] === true;
  const isFrontierCell = (x: number, y: number) => {
    if (isStencil(x, y)) {
      return false;
    }
    if (touchesSea(y, height)) {
      return true;
    }
    return neighbors4(x, y, width, height).some((n) => isStencil(n.x, n.y));
  };

  for (const cell of beach.cells) {
    if (cell.kind === 'rock') {
      continue;
    }
    if (isStencil(cell.x, cell.y)) {
      inStencil.push({ x: cell.x, y: cell.y });
    } else if (isFrontierCell(cell.x, cell.y)) {
      frontier.push({ x: cell.x, y: cell.y });
    } else {
      far.push({ x: cell.x, y: cell.y });
    }
  }

  rngShuffle(rng, inStencil);
  rngShuffle(rng, frontier);
  rngShuffle(rng, far);

  let next = cloneBeach(beach);
  // Start from the solved state: stencil low, everything else high.
  next = {
    ...next,
    cells: next.cells.map((cell) => {
      if (cell.kind === 'rock') {
        return cell;
      }
      return {
        ...cell,
        height: isStencil(cell.x, cell.y) ? 'low' : 'high',
      };
    }),
  };

  const take = (pool: Point[], count: number, heightTo: 'low' | 'high') => {
    let used = 0;
    for (const point of pool) {
      if (used >= count) {
        break;
      }
      const cell = cellAt(next, point.x, point.y);
      if (cell === undefined || cell.kind === 'rock') {
        continue;
      }
      next = {
        ...next,
        cells: next.cells.map((c) =>
          c.x === point.x && c.y === point.y ? { ...c, height: heightTo } : c
        ),
      };
      used += 1;
    }
  };

  take(inStencil, fills, 'high');
  take(frontier, decoys, 'low');
  take(far, isolated, 'low');
  return next;
}

function buildAttempt(
  date: string,
  attempt: number,
  difficulty: DifficultyConfig,
  heritage: readonly Point[],
  preferTemplate: boolean,
  relaxPar: boolean
): Puzzle | undefined {
  const rng = seedFor(date, attempt, preferTemplate ? 'tmpl' : 'org');
  const { width, height } = difficulty;
  const rockCount = rngRange(rng, difficulty.rocks);
  const rocks = placeRocks(rng, width, height, rockCount, heritage, []);

  let shape: Point[] | undefined;
  if (preferTemplate) {
    shape = tryTemplateShape(rng, width, height, rocks, difficulty.target);
  }
  if (shape === undefined) {
    shape = growOrganic(rng, width, height, rocks, difficulty.target);
  }
  if (shape === undefined) {
    return undefined;
  }

  const stencil = stencilFromPoints(shape, width, height);
  const base = beachWithRocks(width, height, rocks);
  if (!isRealizableStencil(base, stencil).ok) {
    return undefined;
  }

  const fills = rngRange(rng, difficulty.fills);
  const decoys = rngRange(rng, difficulty.decoys);
  const isolated = rngRange(rng, difficulty.isolated);
  const beach = applyScramble(rng, base, stencil, fills, decoys, isolated);
  const certified = certifyPuzzle(beach, stencil);
  if (!certified.ok) {
    return undefined;
  }
  const parOk =
    relaxPar ||
    (certified.par >= difficulty.par.min && certified.par <= difficulty.par.max);
  if (!parOk) {
    return undefined;
  }
  if (certified.par === 0 && !relaxPar) {
    return undefined;
  }
  const budget = certified.par + difficulty.slack;
  return {
    date,
    weekday: weekdayName(date),
    weekdayIndex: weekdayIndex(date),
    beach,
    stencil,
    par: certified.par,
    budget,
    solution: certified.moves,
  };
}

function guaranteedPuzzle(date: string, difficulty: DifficultyConfig, heritage: readonly Point[]): Puzzle {
  const { width, height } = difficulty;
  const rng = seedFor(date, 9999, 'guarantee');
  const rocks = placeRocks(rng, width, height, Math.min(2, difficulty.rocks.min), heritage, []);
  const shape = fallbackChannel(width, height, rocks) ?? [{ x: 0, y: height - 1 }];
  const stencil = stencilFromPoints(shape, width, height);
  const base = beachWithRocks(width, height, rocks);
  const fills = Math.min(2, Math.max(1, shape.length - 1));
  const decoys = 1;
  const beach = applyScramble(rng, base, stencil, fills, decoys, 0);
  const certified = certifyPuzzle(beach, stencil);
  if (certified.ok) {
    return {
      date,
      weekday: weekdayName(date),
      weekdayIndex: weekdayIndex(date),
      beach,
      stencil,
      par: certified.par,
      budget: certified.par + Math.max(1, difficulty.slack),
      solution: certified.moves,
    };
  }
  // Absolute fallback: a solved single sea cell. Par 0, budget 1.
  const safeShape = fallbackChannel(width, height, []) ?? [{ x: 0, y: height - 1 }];
  const safeStencil = stencilFromPoints(safeShape, width, height);
  const safeBeach = applyScramble(rng, makeBeach(width, height), safeStencil, 1, 0, 0);
  const safe = certifyPuzzle(safeBeach, safeStencil);
  return {
    date,
    weekday: weekdayName(date),
    weekdayIndex: weekdayIndex(date),
    beach: safeBeach,
    stencil: safeStencil,
    par: safe.ok ? safe.par : 1,
    budget: 3,
    solution: safe.ok ? safe.moves : [{ x: safeShape[0]?.x ?? 0, y: safeShape[0]?.y ?? height - 1, action: 'dig' }],
  };
}

/**
 * Deterministic daily generator. The same UTC date (and heritage rocks)
 * always yields the same certified puzzle. Works backwards from a target
 * wet shape: solved beach, then fills (player must dig) and frontier
 * decoys (player must raise), plus isolated visual decoys that do not
 * change par.
 */
export function generatePuzzle(date: string, options: GenerateOptions = {}): Puzzle {
  if (!isDateString(date)) {
    throw new Error(`Tidemark expected a UTC date YYYY-MM-DD, got "${date}".`);
  }
  const difficulty = options.difficulty ?? difficultyForDate(date);
  const heritage = options.heritageRocks ?? [];

  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
    const relaxPar = attempt >= 80;
    const preferTemplate = attempt % 3 !== 2;
    const puzzle = buildAttempt(date, attempt, difficulty, heritage, preferTemplate, relaxPar);
    if (puzzle) {
      return puzzle;
    }
  }
  return guaranteedPuzzle(date, difficulty, heritage);
}

export function generatePuzzleOrThrow(date: string, options?: GenerateOptions): Puzzle {
  const puzzle = generatePuzzle(date, options);
  const certified = certifyPuzzle(puzzle.beach, puzzle.stencil);
  if (!certified.ok) {
    throw new Error(`Generated an uncertified puzzle for ${date}: ${certified.reason}`);
  }
  return puzzle;
}
