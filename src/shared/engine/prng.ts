/**
 * Deterministic PRNG utilities.
 *
 * Seeds hash with cyrb128 and stream with sfc32. Both are integer-only
 * (Math.imul and unsigned shifts) so results are stable across JS engines.
 * The stream is in [0, 1). Never use Math.random in the engine.
 */

function cyrb128(seed: string): [number, number, number, number] {
  let h1 = 1779033703;
  let h2 = 3144134277;
  let h3 = 1013904242;
  let h4 = 2773480762;
  for (let i = 0; i < seed.length; i += 1) {
    const k = seed.charCodeAt(i);
    h1 = h2 ^ Math.imul(h1 ^ k, 597399067);
    h2 = h3 ^ Math.imul(h2 ^ k, 2869860233);
    h3 = h4 ^ Math.imul(h3 ^ k, 951274213);
    h4 = h1 ^ Math.imul(h4 ^ k, 2716044179);
  }
  h1 = Math.imul(h3 ^ (h1 >>> 18), 597399067);
  h2 = Math.imul(h4 ^ (h2 >>> 22), 2869860233);
  h3 = Math.imul(h1 ^ (h3 >>> 17), 951274213);
  h4 = Math.imul(h2 ^ (h4 >>> 19), 2716044179);
  h1 ^= h2 ^ h3 ^ h4;
  h2 ^= h1;
  h3 ^= h1;
  h4 ^= h1;
  return [h1 >>> 0, h2 >>> 0, h3 >>> 0, h4 >>> 0];
}

function sfc32(a: number, b: number, c: number, d: number): () => number {
  let aa = a >>> 0;
  let bb = b >>> 0;
  let cc = c >>> 0;
  let dd = d >>> 0;
  return () => {
    const t = (aa + bb + dd) >>> 0;
    dd = (dd + 1) >>> 0;
    aa = bb ^ (bb >>> 9);
    bb = (cc + (cc << 3)) >>> 0;
    cc = ((cc << 21) | (cc >>> 11)) >>> 0;
    cc = (cc + t) >>> 0;
    return (t >>> 0) / 4294967296;
  };
}

export type Rng = () => number;

/** Build a deterministic stream from a string seed. */
export function rngFromSeed(seed: string): Rng {
  const [a, b, c, d] = cyrb128(seed);
  return sfc32(a, b, c, d);
}

/** Inclusive integer in [min, max]. */
export function rngInt(rng: Rng, min: number, max: number): number {
  if (max < min) {
    return min;
  }
  const span = max - min + 1;
  return min + Math.floor(rng() * span);
}

export function rngPick<T>(rng: Rng, items: readonly T[]): T | undefined {
  if (items.length === 0) {
    return undefined;
  }
  const last = items.length - 1;
  return items[rngInt(rng, 0, last)];
}

/** In-place Fisher–Yates shuffle; returns the same array. */
export function rngShuffle<T>(rng: Rng, items: T[]): T[] {
  for (let i = items.length - 1; i > 0; i -= 1) {
    const j = rngInt(rng, 0, i);
    const a = items[i];
    const b = items[j];
    if (a === undefined || b === undefined) {
      continue;
    }
    items[i] = b;
    items[j] = a;
  }
  return items;
}

export function rngRange(rng: Rng, range: { min: number; max: number }): number {
  return rngInt(rng, range.min, range.max);
}
