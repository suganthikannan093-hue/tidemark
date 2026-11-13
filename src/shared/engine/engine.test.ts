import { describe, expect, it } from 'vitest';
import { formatResultCard } from './card';
import { WEEKDAY_DIFFICULTY, difficultyForDate, weekdayName } from './difficulty';
import { floodTide, isRealizableStencil, simulateTide, tideMatches } from './flood';
import { generatePuzzle } from './generator';
import {
  cellAt,
  fingerprintBeach,
  fingerprintStencil,
  idx,
  isDateString,
  makeBeach,
  setHeight,
  stencilFromPoints,
  weekdayIndex,
} from './grid';
import { rngFromSeed, rngInt } from './prng';
import { SHAPE_TEMPLATES } from './shapes';
import { applyMoves, certifyPuzzle, exhaustivePar, tryShovel } from './solver';
import { starCount } from './stars';
import type { Beach, Point, Stencil } from './types';
import { validateUgc } from './validator';

function sandBeach(width: number, height: number, lows: readonly Point[], rocks: readonly Point[] = []): Beach {
  const lowSet = new Set(lows.map((p) => `${p.x},${p.y}`));
  const rockSet = new Set(rocks.map((p) => `${p.x},${p.y}`));
  return makeBeach(width, height, (x, y) => {
    if (rockSet.has(`${x},${y}`)) {
      return { kind: 'rock', height: 'high' };
    }
    return { kind: 'sand', height: lowSet.has(`${x},${y}`) ? 'low' : 'high' };
  });
}

function stencilOf(width: number, height: number, points: readonly Point[]): Stencil {
  return stencilFromPoints(points, width, height);
}

function column(x: number, y0: number, y1: number): Point[] {
  const points: Point[] = [];
  for (let y = y0; y <= y1; y += 1) {
    points.push({ x, y });
  }
  return points;
}

describe('prng', () => {
  it('is deterministic for a given seed', () => {
    const a = rngFromSeed('tidemark:test');
    const b = rngFromSeed('tidemark:test');
    const seqA = Array.from({ length: 32 }, () => a());
    const seqB = Array.from({ length: 32 }, () => b());
    expect(seqA).toEqual(seqB);
  });

  it('diverges for different seeds', () => {
    const a = rngFromSeed('tidemark:alpha');
    const b = rngFromSeed('tidemark:beta');
    const seqA = Array.from({ length: 8 }, () => a());
    const seqB = Array.from({ length: 8 }, () => b());
    expect(seqA).not.toEqual(seqB);
  });

  it('draws inclusive integers without leaving the range', () => {
    const rng = rngFromSeed('tidemark:ints');
    for (let i = 0; i < 200; i += 1) {
      const n = rngInt(rng, 3, 7);
      expect(n).toBeGreaterThanOrEqual(3);
      expect(n).toBeLessThanOrEqual(7);
    }
  });
});

describe('dates', () => {
  it('accepts real UTC calendar dates and rejects impossible ones', () => {
    expect(isDateString('2026-11-14')).toBe(true);
    expect(isDateString('2026-02-29')).toBe(false);
    expect(isDateString('2024-02-29')).toBe(true);
    expect(isDateString('14-11-2026')).toBe(false);
    expect(isDateString('2026-11-32')).toBe(false);
  });

  it('uses UTC weekdays (2026-11-14 is a Saturday)', () => {
    expect(weekdayIndex('2026-11-14')).toBe(6);
    expect(weekdayName('2026-11-14')).toBe('saturday');
    expect(weekdayIndex('2026-11-16')).toBe(1);
    expect(weekdayName('2026-11-16')).toBe('monday');
  });
});

describe('flood fill', () => {
  it('floods a straight channel from the sea and stops at a dune', () => {
    // 3x4 beach, sea at y=3. A channel up the middle: (1,3)(1,2)(1,1)
    const beach = sandBeach(3, 4, [
      { x: 1, y: 3 },
      { x: 1, y: 2 },
      { x: 1, y: 1 },
    ]);
    const { wet, distance } = floodTide(beach);
    expect(wet[idx(1, 3, 3)]).toBe(true);
    expect(wet[idx(1, 2, 3)]).toBe(true);
    expect(wet[idx(1, 1, 3)]).toBe(true);
    expect(wet[idx(1, 0, 3)]).toBe(false);
    expect(wet[idx(0, 3, 3)]).toBe(false);
    expect(distance[idx(1, 3, 3)]).toBe(0);
    expect(distance[idx(1, 2, 3)]).toBe(1);
    expect(distance[idx(1, 1, 3)]).toBe(2);
  });

  it('does not leak through diagonals', () => {
    // Sea-edge (0,2) is low; diagonal inland (1,1) is low. 4-connected flood must not wet (1,1).
    const beach = sandBeach(3, 3, [
      { x: 0, y: 2 },
      { x: 1, y: 1 },
    ]);
    const { wet } = floodTide(beach);
    expect(wet[idx(0, 2, 3)]).toBe(true);
    expect(wet[idx(1, 1, 3)]).toBe(false);
  });

  it('is blocked by a rock in a channel', () => {
    const beach = sandBeach(
      3,
      4,
      [
        { x: 1, y: 3 },
        { x: 1, y: 1 },
      ],
      [{ x: 1, y: 2 }]
    );
    const { wet } = floodTide(beach);
    expect(wet[idx(1, 3, 3)]).toBe(true);
    expect(wet[idx(1, 1, 3)]).toBe(false);
  });

  it('can flood two sea-touching islands independently', () => {
    const beach = sandBeach(5, 3, [
      { x: 0, y: 2 },
      { x: 0, y: 1 },
      { x: 4, y: 2 },
      { x: 4, y: 1 },
    ]);
    const { wet } = floodTide(beach);
    expect(wet[idx(0, 1, 5)]).toBe(true);
    expect(wet[idx(4, 1, 5)]).toBe(true);
    expect(wet[idx(2, 2, 5)]).toBe(false);
  });
});

describe('constructive par solver', () => {
  it('reports par 0 on an already solved beach', () => {
    const shape = column(1, 1, 3);
    const beach = sandBeach(3, 4, shape);
    const stencil = stencilOf(3, 4, shape);
    const result = certifyPuzzle(beach, stencil);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.par).toBe(0);
      expect(result.moves).toEqual([]);
    }
  });

  it('counts a single fill as par 1 (one dig)', () => {
    const shape = column(1, 1, 3);
    const beach = sandBeach(3, 4, [
      { x: 1, y: 3 },
      { x: 1, y: 2 },
    ]);
    const stencil = stencilOf(3, 4, shape);
    const result = certifyPuzzle(beach, stencil);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.par).toBe(1);
      expect(result.moves).toEqual([{ x: 1, y: 1, action: 'dig' }]);
      expect(tideMatches(applyMoves(beach, result.moves), stencil)).toBe(true);
    }
  });

  it('counts a single adjacent decoy as par 1 (one raise)', () => {
    const shape = column(1, 1, 3);
    const beach = sandBeach(3, 4, [...shape, { x: 2, y: 2 }]);
    const stencil = stencilOf(3, 4, shape);
    const result = certifyPuzzle(beach, stencil);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.par).toBe(1);
      expect(result.moves).toEqual([{ x: 2, y: 2, action: 'raise' }]);
    }
  });

  it('adds fills and decoys: par 2', () => {
    const shape = column(1, 1, 3);
    const beach = sandBeach(3, 4, [
      { x: 1, y: 3 },
      { x: 1, y: 2 },
      { x: 0, y: 2 },
    ]);
    const stencil = stencilOf(3, 4, shape);
    const result = certifyPuzzle(beach, stencil);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.par).toBe(2);
      expect(tideMatches(applyMoves(beach, result.moves), stencil)).toBe(true);
    }
  });

  it('ignores an isolated low cell that the tide cannot reach (par 0)', () => {
    const shape = column(0, 2, 3);
    const beach = sandBeach(4, 4, [...shape, { x: 3, y: 0 }]);
    const stencil = stencilOf(4, 4, shape);
    const result = certifyPuzzle(beach, stencil);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.par).toBe(0);
    }
  });

  it('raises only the sea-frontier cell of a decoy chain, not the inland tail', () => {
    // Sea-A-B is a puddle away from T. Only A (sea-adjacent) must be raised.
    const shape = column(3, 2, 3);
    const beach = sandBeach(4, 4, [...shape, { x: 0, y: 3 }, { x: 0, y: 2 }]);
    const stencil = stencilOf(4, 4, shape);
    const result = certifyPuzzle(beach, stencil);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.par).toBe(1);
      expect(result.moves).toEqual([{ x: 0, y: 3, action: 'raise' }]);
      const solved = applyMoves(beach, result.moves);
      expect(tideMatches(solved, stencil)).toBe(true);
      // The inland tail can stay low; it is now isolated.
      expect(cellAt(solved, 0, 2)?.height).toBe('low');
    }
  });

  it('rejects a mark that sits on a rock', () => {
    const shape = column(1, 1, 3);
    const beach = sandBeach(3, 4, shape, [{ x: 1, y: 2 }]);
    const stencil = stencilOf(3, 4, shape);
    const result = certifyPuzzle(beach, stencil);
    expect(result.ok).toBe(false);
  });

  it('rejects a mark that never reaches the sea', () => {
    const shape = [
      { x: 1, y: 0 },
      { x: 1, y: 1 },
    ];
    const beach = sandBeach(3, 4, []);
    const stencil = stencilOf(3, 4, shape);
    const result = certifyPuzzle(beach, stencil);
    expect(result.ok).toBe(false);
  });

  it('agrees with exhaustive search on small crafted boards', () => {
    const cases: { beach: Beach; stencil: Stencil }[] = [
      {
        beach: sandBeach(3, 4, column(1, 1, 3)),
        stencil: stencilOf(3, 4, column(1, 1, 3)),
      },
      {
        beach: sandBeach(3, 4, [
          { x: 1, y: 3 },
          { x: 1, y: 2 },
        ]),
        stencil: stencilOf(3, 4, column(1, 1, 3)),
      },
      {
        beach: sandBeach(3, 4, [...column(1, 1, 3), { x: 2, y: 2 }]),
        stencil: stencilOf(3, 4, column(1, 1, 3)),
      },
      {
        beach: sandBeach(4, 4, [...column(0, 2, 3), { x: 3, y: 3 }, { x: 3, y: 2 }]),
        stencil: stencilOf(4, 4, column(0, 2, 3)),
      },
      {
        beach: sandBeach(3, 4, [
          { x: 1, y: 3 },
          { x: 0, y: 2 },
        ]),
        stencil: stencilOf(3, 4, [
          { x: 1, y: 3 },
          { x: 1, y: 2 },
          { x: 1, y: 1 },
        ]),
      },
    ];

    for (const trial of cases) {
      const constructive = certifyPuzzle(trial.beach, trial.stencil);
      const exhaustive = exhaustivePar(trial.beach, trial.stencil, 8, 16);
      expect(constructive.ok).toBe(true);
      expect(exhaustive.par).not.toBeNull();
      if (constructive.ok && exhaustive.par !== null) {
        expect(constructive.par).toBe(exhaustive.par);
      }
    }
  });
});

describe('tryShovel', () => {
  it('digs, raises, and refuses rocks or no-ops', () => {
    const beach = sandBeach(3, 3, [{ x: 0, y: 2 }], [{ x: 1, y: 1 }]);
    const dug = tryShovel(beach, 2, 2, 'dig');
    expect(dug.ok).toBe(true);
    const already = tryShovel(beach, 0, 2, 'dig');
    expect(already.ok).toBe(false);
    const rock = tryShovel(beach, 1, 1, 'dig');
    expect(rock.ok).toBe(false);
    const raised = tryShovel(beach, 0, 2, 'raise');
    expect(raised.ok).toBe(true);
    if (raised.ok) {
      expect(cellAt(raised.beach, 0, 2)?.height).toBe('high');
    }
  });
});

describe('stars', () => {
  it('awards 3 / 2 / 1 / 0 by par and budget', () => {
    expect(starCount(4, 4, 6, true)).toBe(3);
    expect(starCount(3, 4, 6, true)).toBe(3);
    expect(starCount(5, 4, 6, true)).toBe(2);
    expect(starCount(6, 4, 6, true)).toBe(1);
    expect(starCount(7, 4, 6, true)).toBe(0);
    expect(starCount(4, 4, 6, false)).toBe(0);
  });
});

describe('shape templates', () => {
  it('every template is a realizable 4-connected sea-touching mark', () => {
    for (const template of SHAPE_TEMPLATES) {
      const width = template.rows.reduce((max, row) => Math.max(max, row.length), 0);
      const height = template.rows.length;
      const points: Point[] = [];
      for (let y = 0; y < height; y += 1) {
        const row = template.rows[y] ?? '';
        for (let x = 0; x < width; x += 1) {
          if (row[x] === '#') {
            points.push({ x, y });
          }
        }
      }
      const beach = makeBeach(width, height);
      const stencil = stencilOf(width, height, points);
      const result = isRealizableStencil(beach, stencil);
      expect(result.ok, `${template.name} should be realizable`).toBe(true);
    }
  });
});

describe('daily generator', () => {
  it('is deterministic for a given date', () => {
    const a = generatePuzzle('2026-12-01');
    const b = generatePuzzle('2026-12-01');
    expect(fingerprintBeach(a.beach)).toBe(fingerprintBeach(b.beach));
    expect(fingerprintStencil(a.stencil)).toBe(fingerprintStencil(b.stencil));
    expect(a.par).toBe(b.par);
    expect(a.budget).toBe(b.budget);
    expect(a.solution).toEqual(b.solution);
  });

  it('produces a different puzzle on a different date', () => {
    const a = generatePuzzle('2026-12-01');
    const b = generatePuzzle('2026-12-02');
    const sameBoard =
      fingerprintBeach(a.beach) === fingerprintBeach(b.beach) &&
      fingerprintStencil(a.stencil) === fingerprintStencil(b.stencil);
    expect(sameBoard).toBe(false);
  });

  it('certifies solvability and a working optimal solution for four weeks of dates', () => {
    // 1 Nov 2026 is a Sunday; cover 28 consecutive UTC dates.
    const start = new Date(Date.UTC(2026, 10, 1));
    for (let i = 0; i < 28; i += 1) {
      const d = new Date(start.getTime() + i * 86400000);
      const date = d.toISOString().slice(0, 10);
      const puzzle = generatePuzzle(date);
      const certified = certifyPuzzle(puzzle.beach, puzzle.stencil);
      expect(certified.ok, `${date} should be solvable`).toBe(true);
      if (certified.ok) {
        expect(puzzle.par).toBe(certified.par);
        expect(puzzle.budget).toBeGreaterThanOrEqual(puzzle.par);
        expect(tideMatches(applyMoves(puzzle.beach, certified.moves), puzzle.stencil)).toBe(
          true
        );
        expect(tideMatches(applyMoves(puzzle.beach, puzzle.solution), puzzle.stencil)).toBe(
          true
        );
        const result = simulateTide(puzzle.beach, puzzle.stencil);
        // The unsolved starting beach should usually not already match
        // (except the guaranteed fallback, which we still accept).
        if (certified.par > 0) {
          expect(result.matches).toBe(false);
        }
      }
    }
  });

  it('follows the Monday difficulty curve', () => {
    const puzzle = generatePuzzle('2026-11-16'); // Monday, 6x7
    expect(puzzle.weekday).toBe('monday');
    expect(puzzle.beach.width).toBe(WEEKDAY_DIFFICULTY.monday.width);
    expect(puzzle.beach.height).toBe(WEEKDAY_DIFFICULTY.monday.height);
    expect(puzzle.par).toBeGreaterThan(0);
    expect(difficultyForDate('2026-11-16').name).toBe('monday');
    expect(puzzle.budget).toBe(puzzle.par + WEEKDAY_DIFFICULTY.monday.slack);
  });

  it('agrees with exhaustive par when the sand count is capped by rocks', () => {
    // Generate Monday, then treat all untouched high sand far from the
    // stencil as rocks so the remaining mutable cells are few.
    const puzzle = generatePuzzle('2026-11-23'); // another Monday
    const certified = certifyPuzzle(puzzle.beach, puzzle.stencil);
    expect(certified.ok).toBe(true);
    if (!certified.ok) {
      return;
    }
    const relevant = new Set(
      certified.moves.map((m) => `${m.x},${m.y}`)
    );
    for (let i = 0; i < puzzle.stencil.wet.length; i += 1) {
      if (puzzle.stencil.wet[i]) {
        const x = i % puzzle.beach.width;
        const y = Math.floor(i / puzzle.beach.width);
        relevant.add(`${x},${y}`);
      }
    }
    const reduced: Beach = {
      width: puzzle.beach.width,
      height: puzzle.beach.height,
      cells: puzzle.beach.cells.map((cell) => {
        const key = `${cell.x},${cell.y}`;
        if (cell.kind === 'rock' || relevant.has(key)) {
          return { ...cell };
        }
        // Freeze irrelevant cells: keep isolated lows as sand (par-neutral)
        // and turn high dunes into rocks so the exhaustive search is small.
        if (cell.height === 'low') {
          return { ...cell };
        }
        return { ...cell, kind: 'rock' as const };
      }),
    };
    const sand = reduced.cells.filter((c) => c.kind === 'sand').length;
    expect(sand).toBeLessThanOrEqual(20);
    const exhaustive = exhaustivePar(reduced, puzzle.stencil, certified.par + 2, 20);
    expect(exhaustive.par).toBe(certified.par);
  });

  it('honours heritage rocks and stays solvable', () => {
    const heritage = [
      { x: 1, y: 1 },
      { x: 2, y: 2 },
    ];
    const a = generatePuzzle('2026-12-07', { heritageRocks: heritage });
    const b = generatePuzzle('2026-12-07', { heritageRocks: heritage });
    expect(fingerprintBeach(a.beach)).toBe(fingerprintBeach(b.beach));
    for (const rock of heritage) {
      expect(cellAt(a.beach, rock.x, rock.y)?.kind).toBe('rock');
    }
    const certified = certifyPuzzle(a.beach, a.stencil);
    expect(certified.ok).toBe(true);
  });

  it('rejects a bad date string', () => {
    expect(() => generatePuzzle('not-a-date')).toThrow();
  });
});

describe('UGC validator', () => {
  it('accepts a simple sea-touching channel and returns a certified board', () => {
    const shape = column(1, 1, 4);
    const result = validateUgc({ width: 5, height: 5, shape });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.par).toBeGreaterThan(0);
      expect(tideMatches(applyMoves(result.beach, result.solution), result.stencil)).toBe(
        true
      );
    }
  });

  it('rejects a shape that never reaches the sea', () => {
    const result = validateUgc({
      width: 5,
      height: 5,
      shape: [
        { x: 1, y: 0 },
        { x: 2, y: 0 },
        { x: 1, y: 1 },
        { x: 2, y: 1 },
      ],
    });
    expect(result.ok).toBe(false);
  });

  it('rejects a shape sitting on a rock', () => {
    const result = validateUgc({
      width: 5,
      height: 5,
      shape: column(1, 1, 4),
      rocks: [{ x: 1, y: 2 }],
    });
    expect(result.ok).toBe(false);
  });

  it('rejects a disconnected inland island joined only diagonally', () => {
    const result = validateUgc({
      width: 5,
      height: 5,
      shape: [
        { x: 0, y: 4 },
        { x: 0, y: 3 },
        { x: 1, y: 2 },
        { x: 2, y: 1 },
      ],
    });
    expect(result.ok).toBe(false);
  });

  it('rejects an empty or tiny mark', () => {
    expect(validateUgc({ width: 5, height: 5, shape: [] }).ok).toBe(false);
    expect(
      validateUgc({
        width: 5,
        height: 5,
        shape: [
          { x: 0, y: 4 },
          { x: 1, y: 4 },
        ],
      }).ok
    ).toBe(false);
  });

  it('certifies a player-supplied solvable board and rejects an unsolvable one', () => {
    const shape = column(1, 0, 3);
    const good = sandBeach(3, 4, [
      { x: 1, y: 3 },
      { x: 1, y: 2 },
      { x: 1, y: 1 },
    ]);
    const accepted = validateUgc({ width: 3, height: 4, shape, beach: good });
    expect(accepted.ok).toBe(true);

    const unsolvable = sandBeach(3, 4, [], [{ x: 1, y: 3 }, { x: 0, y: 3 }, { x: 2, y: 3 }]);
    const rejected = validateUgc({
      width: 3,
      height: 4,
      shape,
      rocks: [
        { x: 1, y: 3 },
        { x: 0, y: 3 },
        { x: 2, y: 3 },
      ],
      beach: unsolvable,
    });
    expect(rejected.ok).toBe(false);
  });
});

describe('result card', () => {
  it('renders a shareable text card with stars and the mark', () => {
    const puzzle = generatePuzzle('2026-11-16');
    const card = formatResultCard({
      date: puzzle.date,
      moves: puzzle.par,
      par: puzzle.par,
      budget: puzzle.budget,
      matched: true,
      stencil: puzzle.stencil,
    });
    expect(card.stars).toBe(3);
    expect(card.text).toContain('Tidemark · 2026-11-16');
    expect(card.text).toContain(`par ${puzzle.par}`);
    expect(card.text).toContain('#');
  });
});

describe('setHeight', () => {
  it('does not lower a rock', () => {
    const beach = sandBeach(2, 2, [], [{ x: 0, y: 1 }]);
    const next = setHeight(beach, 0, 1, 'low');
    expect(cellAt(next, 0, 1)?.kind).toBe('rock');
    expect(cellAt(next, 0, 1)?.height).toBe('high');
  });
});
