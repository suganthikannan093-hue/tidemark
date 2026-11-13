import type { Beach, BeachCell, CellHeight, Point, Stencil } from './types';

export const DATE_PATTERN = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;

export function isDateString(value: string): boolean {
  if (!DATE_PATTERN.test(value)) {
    return false;
  }
  const year = Number(value.slice(0, 4));
  const month = Number(value.slice(5, 7));
  const day = Number(value.slice(8, 10));
  const utc = new Date(Date.UTC(year, month - 1, day));
  return (
    utc.getUTCFullYear() === year &&
    utc.getUTCMonth() === month - 1 &&
    utc.getUTCDate() === day
  );
}

export function weekdayIndex(date: string): number {
  const year = Number(date.slice(0, 4));
  const month = Number(date.slice(5, 7));
  const day = Number(date.slice(8, 10));
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

export function idx(x: number, y: number, width: number): number {
  return y * width + x;
}

export function inBounds(x: number, y: number, width: number, height: number): boolean {
  return x >= 0 && y >= 0 && x < width && y < height;
}

export const CARDINALS: readonly Point[] = [
  { x: 0, y: 1 },
  { x: 0, y: -1 },
  { x: 1, y: 0 },
  { x: -1, y: 0 },
];

/** Four-connected neighbours that sit on the board. Water does not leak through diagonals. */
export function neighbors4(
  x: number,
  y: number,
  width: number,
  height: number
): Point[] {
  const result: Point[] = [];
  for (const step of CARDINALS) {
    const nx = x + step.x;
    const ny = y + step.y;
    if (inBounds(nx, ny, width, height)) {
      result.push({ x: nx, y: ny });
    }
  }
  return result;
}

export function touchesSea(y: number, height: number): boolean {
  return y === height - 1;
}

export function cellAt(beach: Beach, x: number, y: number): BeachCell | undefined {
  if (!inBounds(x, y, beach.width, beach.height)) {
    return undefined;
  }
  return beach.cells[idx(x, y, beach.width)];
}

export function isBlocked(cell: BeachCell | undefined): boolean {
  return cell === undefined || cell.kind === 'rock';
}

export function isLowSand(cell: BeachCell | undefined): boolean {
  return cell !== undefined && cell.kind === 'sand' && cell.height === 'low';
}

export function emptyWetMask(width: number, height: number): boolean[] {
  return Array.from({ length: width * height }, () => false);
}

export function pointsToMask(
  points: readonly Point[],
  width: number,
  height: number
): boolean[] {
  const mask = emptyWetMask(width, height);
  for (const point of points) {
    if (inBounds(point.x, point.y, width, height)) {
      mask[idx(point.x, point.y, width)] = true;
    }
  }
  return mask;
}

export function maskToPoints(mask: readonly boolean[], width: number): Point[] {
  const points: Point[] = [];
  for (let i = 0; i < mask.length; i += 1) {
    if (mask[i]) {
      points.push({ x: i % width, y: Math.floor(i / width) });
    }
  }
  return points;
}

export function countTrue(mask: readonly boolean[]): number {
  let n = 0;
  for (const value of mask) {
    if (value) {
      n += 1;
    }
  }
  return n;
}

export function masksEqual(a: readonly boolean[], b: readonly boolean[]): boolean {
  if (a.length !== b.length) {
    return false;
  }
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] !== b[i]) {
      return false;
    }
  }
  return true;
}

export function makeBeach(
  width: number,
  height: number,
  init?: (x: number, y: number) => Pick<BeachCell, 'kind' | 'height'>
): Beach {
  const cells: BeachCell[] = [];
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const given = init ? init(x, y) : { kind: 'sand' as const, height: 'high' as const };
      cells.push({ x, y, kind: given.kind, height: given.height });
    }
  }
  return { width, height, cells };
}

export function cloneBeach(beach: Beach): Beach {
  return {
    width: beach.width,
    height: beach.height,
    cells: beach.cells.map((cell) => ({
      x: cell.x,
      y: cell.y,
      kind: cell.kind,
      height: cell.height,
    })),
  };
}

export function setHeight(beach: Beach, x: number, y: number, height: CellHeight): Beach {
  const next = cloneBeach(beach);
  const cell = cellAt(next, x, y);
  if (cell === undefined || cell.kind === 'rock') {
    return next;
  }
  cell.height = height;
  return next;
}

export function stencilFromPoints(
  points: readonly Point[],
  width: number,
  height: number
): Stencil {
  return { width, height, wet: pointsToMask(points, width, height) };
}

export function stencilPoints(stencil: Stencil): Point[] {
  return maskToPoints(stencil.wet, stencil.width);
}

/** A compact, order-insensitive fingerprint used in determinism tests. */
export function fingerprintBeach(beach: Beach): string {
  const parts: string[] = [`${beach.width}x${beach.height}`];
  for (const cell of beach.cells) {
    const mark = cell.kind === 'rock' ? 'R' : cell.height === 'low' ? 'L' : 'H';
    parts.push(mark);
  }
  return parts.join('');
}

export function fingerprintStencil(stencil: Stencil): string {
  return stencil.wet.map((wet) => (wet ? '1' : '0')).join('');
}

export function samePoints(a: readonly Point[], b: readonly Point[]): boolean {
  if (a.length !== b.length) {
    return false;
  }
  const key = (p: Point) => `${p.x},${p.y}`;
  const set = new Set(a.map(key));
  for (const point of b) {
    if (!set.has(key(point))) {
      return false;
    }
  }
  return true;
}

/** Today's date in UTC, YYYY-MM-DD. Daily tides are shared worldwide on this key. */
export function utcToday(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10);
}
