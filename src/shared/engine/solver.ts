import { floodTide, isRealizableStencil, tideMatches } from './flood';
import { cellAt, idx, neighbors4, setHeight, touchesSea } from './grid';
import type { Beach, CertifyResult, Move, Point, Stencil } from './types';

/**
 * Exact par solver for Tidemark.
 *
 * Heights are binary (low channel / high dune), rocks are fixed, and a
 * solve requires the flood-fill from the sea to equal the stencil exactly.
 *
 * Theorem. Let T be the stencil (assumed realizable: opening every cell of
 * T and leaving the rest high floods exactly T). Let D be the cells of T
 * that are currently high (mandatory digs). After those digs, let E be the
 * currently-low cells outside T that the tide would reach. Let R be the
 * cells of E that touch T or the sea (the leak frontier). Then the minimum
 * shovel count is |D| + |R|, and digging D then raising R is an optimal
 * solution.
 *
 * Necessity: every cell of T must be low to get wet, so |D| digs are
 * required. After T is low, every T-adjacent low cell outside T gets wet
 * through T, and every sea-adjacent low cell outside T gets wet from the
 * sea, so those frontier cells must all be raised. Hence |D| + |R| is a
 * lower bound.
 *
 * Sufficiency: after digging D and raising R, T is all low and every
 * leak-frontier cell is high. Remaining low cells outside T were only
 * reachable through R, so they stay dry. T itself floods (realizability
 * plus monotonicity of flood-fill). Hence Flood = T, and the bound is tight.
 *
 * Isolated low cells that the tide never reaches do not affect par and are
 * left alone.
 */
export function certifyPuzzle(beach: Beach, stencil: Stencil): CertifyResult {
  const realizable = isRealizableStencil(beach, stencil);
  if (!realizable.ok) {
    return { ok: false, solvable: false, reason: realizable.reason };
  }

  const { width, height } = beach;
  const mandatoryDigs: Move[] = [];
  for (const cell of beach.cells) {
    const want = stencil.wet[idx(cell.x, cell.y, width)] === true;
    if (!want) {
      continue;
    }
    if (cell.kind === 'rock') {
      return {
        ok: false,
        solvable: false,
        reason: 'The mark sits on a rock, which the tide cannot wet.',
      };
    }
    if (cell.height === 'high') {
      mandatoryDigs.push({ x: cell.x, y: cell.y, action: 'dig' });
    }
  }

  // Virtually open every stencil cell, leave the rest of the beach as-is.
  let virtual = beach;
  for (const dig of mandatoryDigs) {
    virtual = setHeight(virtual, dig.x, dig.y, 'low');
  }

  const flooded = floodTide(virtual).wet;
  for (let i = 0; i < stencil.wet.length; i += 1) {
    if (stencil.wet[i] === true && flooded[i] !== true) {
      return {
        ok: false,
        solvable: false,
        reason: 'Even with the whole mark dug, the tide cannot reach every cell.',
      };
    }
  }

  const extras: Point[] = [];
  for (let i = 0; i < flooded.length; i += 1) {
    if (flooded[i] === true && stencil.wet[i] !== true) {
      extras.push({ x: i % width, y: Math.floor(i / width) });
    }
  }

  const mandatoryRaises: Move[] = [];
  for (const point of extras) {
    if (isFrontierLeak(point, stencil, width, height)) {
      const cell = cellAt(beach, point.x, point.y);
      if (cell === undefined || cell.kind === 'rock') {
        return {
          ok: false,
          solvable: false,
          reason: 'A rock sits on a cell the solver would need to raise.',
        };
      }
      mandatoryRaises.push({ x: point.x, y: point.y, action: 'raise' });
    }
  }

  const moves: Move[] = [...mandatoryDigs, ...mandatoryRaises];
  const solved = applyMoves(beach, moves);
  if (!tideMatches(solved, stencil)) {
    return {
      ok: false,
      solvable: false,
      reason: 'The constructive solution did not match the mark. This is a solver bug.',
    };
  }

  return { ok: true, solvable: true, par: moves.length, moves };
}

function isFrontierLeak(point: Point, stencil: Stencil, width: number, height: number): boolean {
  if (touchesSea(point.y, height)) {
    return true;
  }
  for (const next of neighbors4(point.x, point.y, width, height)) {
    if (stencil.wet[idx(next.x, next.y, width)] === true) {
      return true;
    }
  }
  return false;
}

export function applyMoves(beach: Beach, moves: readonly Move[]): Beach {
  let next = beach;
  for (const move of moves) {
    next = applyMove(next, move);
  }
  return next;
}

export function applyMove(beach: Beach, move: Move): Beach {
  const cell = cellAt(beach, move.x, move.y);
  if (cell === undefined || cell.kind === 'rock') {
    return beach;
  }
  if (move.action === 'dig') {
    return setHeight(beach, move.x, move.y, 'low');
  }
  return setHeight(beach, move.x, move.y, 'high');
}

/**
 * A legal player shovel: dig lowers high sand, raise lifts low sand.
 * Rocks and no-ops (already at the requested height) are rejected.
 */
export function tryShovel(
  beach: Beach,
  x: number,
  y: number,
  action: Move['action']
): { ok: true; beach: Beach; move: Move } | { ok: false; reason: string } {
  const cell = cellAt(beach, x, y);
  if (cell === undefined) {
    return { ok: false, reason: 'That cell is off the beach.' };
  }
  if (cell.kind === 'rock') {
    return { ok: false, reason: 'Rocks are fixed — the shovel cannot move them.' };
  }
  if (action === 'dig' && cell.height === 'low') {
    return { ok: false, reason: 'That channel is already dug.' };
  }
  if (action === 'raise' && cell.height === 'high') {
    return { ok: false, reason: 'That dune is already high.' };
  }
  const move: Move = { x, y, action };
  return { ok: true, beach: applyMove(beach, move), move };
}

/**
 * Exhaustive combination search for exact par on small boards.
 * Used in tests as an independent proof of the constructive solver.
 * Returns null if the sand-cell count exceeds `maxSand` or no solution
 * exists within `maxMoves`.
 */
export function exhaustivePar(
  beach: Beach,
  stencil: Stencil,
  maxMoves = 12,
  maxSand = 20
): { par: number; moves: Move[] } | { par: null } {
  const sands = beach.cells.filter((cell) => cell.kind === 'sand');
  if (sands.length > maxSand) {
    return { par: null };
  }

  const certified = certifyPuzzle(beach, stencil);
  const limit = certified.ok ? Math.min(maxMoves, certified.par) : maxMoves;

  type Sand = { x: number; y: number; height: 'low' | 'high' };
  const mutable: Sand[] = sands.map((cell) => ({
    x: cell.x,
    y: cell.y,
    height: cell.height,
  }));

  const flip = (subset: number[]): { beach: Beach; moves: Move[] } => {
    const moves: Move[] = [];
    const next = {
      width: beach.width,
      height: beach.height,
      cells: beach.cells.map((cell) => ({ ...cell })),
    };
    for (const index of subset) {
      const sand = mutable[index];
      if (sand === undefined) {
        continue;
      }
      const i = idx(sand.x, sand.y, beach.width);
      const cell = next.cells[i];
      if (cell === undefined || cell.kind === 'rock') {
        continue;
      }
      const action = sand.height === 'high' ? 'dig' : 'raise';
      cell.height = sand.height === 'high' ? 'low' : 'high';
      moves.push({ x: sand.x, y: sand.y, action });
    }
    return { beach: next, moves };
  };

  if (tideMatches(beach, stencil)) {
    return { par: 0, moves: [] };
  }

  const n = mutable.length;
  const subset: number[] = [];

  const search = (start: number, remaining: number): { par: number; moves: Move[] } | undefined => {
    if (remaining === 0) {
      const trial = flip(subset);
      if (tideMatches(trial.beach, stencil)) {
        return { par: trial.moves.length, moves: trial.moves };
      }
      return undefined;
    }
    for (let i = start; i <= n - remaining; i += 1) {
      subset.push(i);
      const found = search(i + 1, remaining - 1);
      subset.pop();
      if (found) {
        return found;
      }
    }
    return undefined;
  };

  for (let k = 1; k <= limit; k += 1) {
    const found = search(0, k);
    if (found) {
      return found;
    }
  }
  return { par: null };
}
