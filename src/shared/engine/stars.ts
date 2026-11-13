import type { StarCount } from './types';

/**
 * Star rating for a matching official (or practice) tide.
 * 3: at or under par.
 * 2: over par but no worse than the midpoint of par and budget.
 * 1: solved within the shovel budget.
 * 0: not a match, or over budget.
 */
export function starCount(moves: number, par: number, budget: number, matched: boolean): StarCount {
  if (!matched || moves < 0 || moves > budget) {
    return 0;
  }
  if (moves <= par) {
    return 3;
  }
  const mid = Math.ceil((par + budget) / 2);
  if (moves <= mid) {
    return 2;
  }
  return 1;
}
