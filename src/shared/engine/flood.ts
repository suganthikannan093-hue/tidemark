import { cellAt, emptyWetMask, idx, isLowSand, maskToPoints, masksEqual, neighbors4, touchesSea } from './grid';
import type { Beach, Point, Stencil, TideResult } from './types';

/**
 * Flood-fill the tide from the southern sea through 4-connected low sand.
 * Rocks and high dunes always block. Returns a wet mask and BFS distances
 * (0 for sea-edge cells, -1 for dry cells).
 */
export function floodTide(beach: Beach): { wet: boolean[]; distance: number[] } {
  const { width, height } = beach;
  const wet = emptyWetMask(width, height);
  const distance = Array.from({ length: width * height }, () => -1);
  const queue: Point[] = [];

  for (let x = 0; x < width; x += 1) {
    const start = cellAt(beach, x, height - 1);
    if (isLowSand(start)) {
      const i = idx(x, height - 1, width);
      wet[i] = true;
      distance[i] = 0;
      queue.push({ x, y: height - 1 });
    }
  }

  let head = 0;
  while (head < queue.length) {
    const current = queue[head];
    head += 1;
    if (current === undefined) {
      continue;
    }
    const currentDist = distance[idx(current.x, current.y, width)] ?? 0;
    for (const next of neighbors4(current.x, current.y, width, height)) {
      const i = idx(next.x, next.y, width);
      if (wet[i]) {
        continue;
      }
      if (!isLowSand(cellAt(beach, next.x, next.y))) {
        continue;
      }
      wet[i] = true;
      distance[i] = currentDist + 1;
      queue.push(next);
    }
  }

  return { wet, distance };
}

export function compareTide(wet: readonly boolean[], stencil: Stencil): Pick<TideResult, 'matches' | 'extra' | 'missing'> {
  const extra: Point[] = [];
  const missing: Point[] = [];
  const size = Math.max(wet.length, stencil.wet.length);
  for (let i = 0; i < size; i += 1) {
    const isWet = wet[i] === true;
    const should = stencil.wet[i] === true;
    if (isWet === should) {
      continue;
    }
    const x = i % stencil.width;
    const y = Math.floor(i / stencil.width);
    if (isWet && !should) {
      extra.push({ x, y });
    } else if (!isWet && should) {
      missing.push({ x, y });
    }
  }
  return { matches: extra.length === 0 && missing.length === 0, extra, missing };
}

export function simulateTide(beach: Beach, stencil: Stencil): TideResult {
  const { wet, distance } = floodTide(beach);
  const compared = compareTide(wet, stencil);
  return { wet, distance, ...compared };
}

export function tideMatches(beach: Beach, stencil: Stencil): boolean {
  const { wet } = floodTide(beach);
  return masksEqual(wet, stencil.wet);
}

/**
 * A shape is a valid stencil on this beach if opening every stencil cell
 * (and leaving everything else high, rocks untouched) floods exactly that shape.
 */
export function isRealizableStencil(beach: Beach, stencil: Stencil): { ok: true } | { ok: false; reason: string } {
  if (stencil.width !== beach.width || stencil.height !== beach.height) {
    return { ok: false, reason: 'Stencil size does not match the beach.' };
  }
  if (stencil.wet.length !== beach.width * beach.height) {
    return { ok: false, reason: 'Stencil mask is the wrong length.' };
  }
  if (stencil.wet.every((wet) => !wet)) {
    return { ok: false, reason: 'The mark is empty — the tide needs a shape to draw.' };
  }

  const opened: Beach = {
    width: beach.width,
    height: beach.height,
    cells: beach.cells.map((cell) => {
      const target = stencil.wet[idx(cell.x, cell.y, beach.width)] === true;
      if (target) {
        if (cell.kind === 'rock') {
          return cell;
        }
        return { ...cell, height: 'low' as const };
      }
      if (cell.kind === 'rock') {
        return cell;
      }
      return { ...cell, height: 'high' as const };
    }),
  };

  for (let i = 0; i < stencil.wet.length; i += 1) {
    if (stencil.wet[i] !== true) {
      continue;
    }
    const cell = opened.cells[i];
    if (cell === undefined || cell.kind === 'rock') {
      return { ok: false, reason: 'The mark sits on a rock, which the tide cannot wet.' };
    }
  }

  const { wet } = floodTide(opened);
  if (!masksEqual(wet, stencil.wet)) {
    const missing = maskToPoints(
      stencil.wet.map((want, i) => want && wet[i] !== true),
      beach.width
    );
    const extra = maskToPoints(
      wet.map((isWet, i) => isWet && stencil.wet[i] !== true),
      beach.width
    );
    if (missing.length > 0) {
      const seaTouch = missing.some((p) => touchesSea(p.y, beach.height));
      if (missing.length === maskToPoints(stencil.wet, beach.width).length || !stencilTouchesSea(stencil)) {
        return { ok: false, reason: 'The mark never reaches the sea, so the tide cannot paint it.' };
      }
      if (!seaTouch) {
        return {
          ok: false,
          reason: 'The mark is not 4-connected to the sea, so some of it would stay dry.',
        };
      }
    }
    if (extra.length > 0) {
      return { ok: false, reason: 'Opening the mark would leak water past its outline.' };
    }
    return { ok: false, reason: 'The tide would not match this mark exactly.' };
  }
  return { ok: true };
}

function stencilTouchesSea(stencil: Stencil): boolean {
  for (let x = 0; x < stencil.width; x += 1) {
    if (stencil.wet[idx(x, stencil.height - 1, stencil.width)]) {
      return true;
    }
  }
  return false;
}
