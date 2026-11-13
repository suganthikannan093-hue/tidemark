import { isRealizableStencil } from './flood';
import { makeBeach, stencilFromPoints } from './grid';
import { rngFromSeed, rngInt } from './prng';
import { certifyPuzzle } from './solver';
import type { Beach, Point, Stencil, UgcValidation } from './types';

export type UgcShapeInput = {
  width: number;
  height: number;
  /** Cells that should be wet. */
  shape: Point[];
  rocks?: Point[];
  /** Optional initial heights; if omitted, a certified scramble is generated. */
  beach?: Beach;
};

const MAX_UGC_WIDTH = 12;
const MAX_UGC_HEIGHT = 12;
const MIN_UGC_SIZE = 4;

/**
 * Stencil Shed validator. UGC is "shapes only": a player submits a wet
 * mark (and optional rocks). The server rejects anything the tide cannot
 * paint, then either certifies a supplied board or builds a solvable one
 * by working backwards from the mark.
 */
export function validateUgc(input: UgcShapeInput): UgcValidation {
  const { width, height, shape } = input;
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 3 || height < 3) {
    return { ok: false, reason: 'A beach needs to be at least 3×3.' };
  }
  if (width > MAX_UGC_WIDTH || height > MAX_UGC_HEIGHT) {
    return {
      ok: false,
      reason: `Marks can be at most ${MAX_UGC_WIDTH}×${MAX_UGC_HEIGHT} so everyone can play on a phone.`,
    };
  }
  if (shape.length < MIN_UGC_SIZE) {
    return { ok: false, reason: 'The mark is too small — use at least four cells.' };
  }
  for (const point of shape) {
    if (!Number.isInteger(point.x) || !Number.isInteger(point.y)) {
      return { ok: false, reason: 'The mark contains an invalid cell.' };
    }
    if (point.x < 0 || point.y < 0 || point.x >= width || point.y >= height) {
      return { ok: false, reason: 'The mark spills off the beach.' };
    }
  }

  const rocks = input.rocks ?? [];
  for (const rock of rocks) {
    if (rock.x < 0 || rock.y < 0 || rock.x >= width || rock.y >= height) {
      return { ok: false, reason: 'A rock sits off the beach.' };
    }
  }

  const rockSet = new Set(rocks.map((p) => `${p.x},${p.y}`));
  const unique = new Set(shape.map((p) => `${p.x},${p.y}`));
  if (unique.size !== shape.length) {
    return { ok: false, reason: 'The mark lists the same cell twice.' };
  }

  const stencil = stencilFromPoints(shape, width, height);
  const foundation =
    input.beach ??
    makeBeach(width, height, (x, y) =>
      rockSet.has(`${x},${y}`)
        ? { kind: 'rock', height: 'high' }
        : { kind: 'sand', height: 'high' }
    );

  if (foundation.width !== width || foundation.height !== height) {
    return { ok: false, reason: 'The beach and the mark are different sizes.' };
  }

  const realizable = isRealizableStencil(foundation, stencil);
  if (!realizable.ok) {
    return { ok: false, reason: realizable.reason };
  }

  if (input.beach) {
    const certified = certifyPuzzle(input.beach, stencil);
    if (!certified.ok) {
      return { ok: false, reason: certified.reason };
    }
    return {
      ok: true,
      reason: 'valid',
      par: certified.par,
      beach: input.beach,
      stencil,
      solution: certified.moves,
    };
  }

  const built = buildBoardFromShape(foundation, stencil, shape);
  const certified = certifyPuzzle(built, stencil);
  if (!certified.ok) {
    return { ok: false, reason: certified.reason };
  }
  return {
    ok: true,
    reason: 'valid',
    par: certified.par,
    beach: built,
    stencil,
    solution: certified.moves,
  };
}

function buildBoardFromShape(foundation: Beach, stencil: Stencil, shape: readonly Point[]): Beach {
  const rng = rngFromSeed(`tidemark:ugc:${shape.map((p) => `${p.x},${p.y}`).sort().join(';')}`);
  const { width, height } = foundation;
  const inStencil = shape.filter((p) => foundation.cells.some((c) => c.x === p.x && c.y === p.y && c.kind === 'sand'));
  const frontier: Point[] = [];
  for (const cell of foundation.cells) {
    if (cell.kind === 'rock') {
      continue;
    }
    if (stencil.wet[cell.y * width + cell.x]) {
      continue;
    }
    const nextTo = neighborsOf(cell.x, cell.y, width, height).some(
      (n) => stencil.wet[n.y * width + n.x]
    );
    const sea = cell.y === height - 1;
    if (nextTo || sea) {
      frontier.push({ x: cell.x, y: cell.y });
    }
  }

  let fills = Math.min(inStencil.length, Math.max(2, Math.floor(inStencil.length / 4)));
  let decoys = Math.min(frontier.length, Math.max(1, Math.floor(frontier.length / 4)));
  fills = Math.min(fills, rngInt(rng, Math.max(1, fills - 1), fills));
  decoys = Math.min(decoys, rngInt(rng, Math.max(0, decoys - 1), decoys));

  const cells = foundation.cells.map((cell) => {
    if (cell.kind === 'rock') {
      return { ...cell };
    }
    return {
      ...cell,
      height: stencil.wet[cell.y * width + cell.x] ? ('low' as const) : ('high' as const),
    };
  });

  const fillPick = shuffled(rng, inStencil).slice(0, fills);
  const decoyPick = shuffled(rng, frontier).slice(0, decoys);
  for (const point of fillPick) {
    const i = point.y * width + point.x;
    const cell = cells[i];
    if (cell && cell.kind === 'sand') {
      cell.height = 'high';
    }
  }
  for (const point of decoyPick) {
    const i = point.y * width + point.x;
    const cell = cells[i];
    if (cell && cell.kind === 'sand') {
      cell.height = 'low';
    }
  }
  return { width, height, cells };
}

function neighborsOf(x: number, y: number, width: number, height: number): Point[] {
  const out: Point[] = [];
  const steps = [
    { x: 0, y: 1 },
    { x: 0, y: -1 },
    { x: 1, y: 0 },
    { x: -1, y: 0 },
  ];
  for (const step of steps) {
    const nx = x + step.x;
    const ny = y + step.y;
    if (nx >= 0 && ny >= 0 && nx < width && ny < height) {
      out.push({ x: nx, y: ny });
    }
  }
  return out;
}

function shuffled<T>(rng: () => number, items: T[]): T[] {
  const copy = items.slice();
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const a = copy[i];
    const b = copy[j];
    if (a !== undefined && b !== undefined) {
      copy[i] = b;
      copy[j] = a;
    }
  }
  return copy;
}
