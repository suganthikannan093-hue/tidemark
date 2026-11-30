import { describe, expect, it } from 'vitest';
import { generatePuzzle, weekdayName, type Point } from '../engine';
import {
  SHED_HEIGHT,
  SHED_SHELLS_PER_WEEK,
  SHED_WIDTH,
  buildCommunityPuzzle,
  communityPuzzleFor,
  createMemoryStore,
  dailyPuzzle,
  ensureDailyPostFor,
  featuredShedStencil,
  keys,
  leaveShedShell,
  listShed,
  placeShapeOnBoard,
  previousUtcDate,
  reviewShedStencil,
  shedAcceptsSubmissions,
  stencilIdFor,
  submitShedStencil,
  weekMonday,
} from './index';

const FRIDAY = '2026-12-04';
const SATURDAY = '2026-12-05';
const SUNDAY = '2026-12-06';
const alice = { userId: 't2_alice', username: 'alice' };
const bob = { userId: 't2_bob', username: 'bob' };
const cara = { userId: 't2_cara', username: 'cara' };

/** A small sea-touching mark the solver will accept on the 8×8 shed board. */
const MARK_A: Point[] = [
  { x: 3, y: 7 },
  { x: 4, y: 7 },
  { x: 5, y: 7 },
  { x: 4, y: 6 },
  { x: 4, y: 5 },
];
const MARK_B: Point[] = [
  { x: 1, y: 7 },
  { x: 2, y: 7 },
  { x: 1, y: 6 },
  { x: 2, y: 6 },
  { x: 2, y: 5 },
  { x: 3, y: 5 },
];

describe('week helpers', () => {
  it('starts the week on Monday UTC, including Sunday', () => {
    expect(weekMonday(FRIDAY)).toBe('2026-11-30');
    expect(weekMonday(SATURDAY)).toBe('2026-11-30');
    expect(weekMonday(SUNDAY)).toBe('2026-11-30');
    expect(weekMonday('2026-11-30')).toBe('2026-11-30');
    expect(shedAcceptsSubmissions(FRIDAY)).toBe(true);
    expect(shedAcceptsSubmissions(SATURDAY)).toBe(false);
    expect(shedAcceptsSubmissions(SUNDAY)).toBe(false);
    expect(shedAcceptsSubmissions('2026-11-30')).toBe(true);
  });
});

describe('placeShapeOnBoard', () => {
  it('aligns the mark to the sea and centres it', () => {
    const placed = placeShapeOnBoard(MARK_A, 8, 8, 9, 10);
    expect(placed).toBeDefined();
    const maxY = Math.max(...(placed ?? []).map((p) => p.y));
    expect(maxY).toBe(9);
    const xs = (placed ?? []).map((p) => p.x);
    expect(Math.min(...xs)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...xs)).toBeLessThan(9);
  });
});

describe('submit and list', () => {
  it('accepts a solvable mark, records par, and hides user ids', async () => {
    const store = createMemoryStore();
    const res = await submitShedStencil(store, {
      today: FRIDAY,
      player: alice,
      width: SHED_WIDTH,
      height: SHED_HEIGHT,
      shape: MARK_A,
      now: 1,
    });
    expect(res.status).toBe('ok');
    if (res.status !== 'ok') return;
    expect(res.stencil.par).toBeGreaterThan(0);
    expect(res.stencil.mine).toBe(true);
    expect(res.stencil.username).toBe('alice');

    const listed = await listShed(store, {
      today: FRIDAY,
      player: bob,
      isModerator: false,
    });
    expect(listed.stencils).toHaveLength(1);
    expect(listed.stencils[0]?.mine).toBe(false);
    expect(listed.canSubmit).toBe(true);
    expect(listed.submitted).toBe(false);
    expect(JSON.stringify(listed)).not.toContain('t2_');
  });

  it('rejects an unsolvable or tiny mark, a weekend submit, and a second mark in the same week', async () => {
    const store = createMemoryStore();
    const tiny = await submitShedStencil(store, {
      today: FRIDAY,
      player: alice,
      width: SHED_WIDTH,
      height: SHED_HEIGHT,
      shape: [
        { x: 0, y: 0 },
        { x: 1, y: 0 },
      ],
      now: 1,
    });
    expect(tiny.status).toBe('error');

    const floating = await submitShedStencil(store, {
      today: FRIDAY,
      player: alice,
      width: SHED_WIDTH,
      height: SHED_HEIGHT,
      shape: [
        { x: 3, y: 0 },
        { x: 4, y: 0 },
        { x: 3, y: 1 },
        { x: 4, y: 1 },
      ],
      now: 1,
    });
    expect(floating.status).toBe('error');

    const weekend = await submitShedStencil(store, {
      today: SATURDAY,
      player: alice,
      width: SHED_WIDTH,
      height: SHED_HEIGHT,
      shape: MARK_A,
      now: 1,
    });
    expect(weekend.status).toBe('error');

    const first = await submitShedStencil(store, {
      today: FRIDAY,
      player: alice,
      width: SHED_WIDTH,
      height: SHED_HEIGHT,
      shape: MARK_A,
      now: 1,
    });
    expect(first.status).toBe('ok');
    const second = await submitShedStencil(store, {
      today: FRIDAY,
      player: alice,
      width: SHED_WIDTH,
      height: SHED_HEIGHT,
      shape: MARK_B,
      now: 2,
    });
    expect(second.status).toBe('error');
  });
});

describe('shed shells and moderator queue', () => {
  it('limits shells, forbids self-shelling, and lets a moderator take a mark down', async () => {
    const store = createMemoryStore();
    await submitShedStencil(store, {
      today: FRIDAY,
      player: alice,
      width: SHED_WIDTH,
      height: SHED_HEIGHT,
      shape: MARK_A,
      now: 1,
    });
    await submitShedStencil(store, {
      today: FRIDAY,
      player: bob,
      width: SHED_WIDTH,
      height: SHED_HEIGHT,
      shape: MARK_B,
      now: 2,
    });
    const aliceId = stencilIdFor(weekMonday(FRIDAY), alice.userId);
    const self = await leaveShedShell(store, {
      today: FRIDAY,
      stencilId: aliceId,
      player: alice,
    });
    expect(self.status).toBe('error');

    const ok = await leaveShedShell(store, {
      today: FRIDAY,
      stencilId: aliceId,
      player: bob,
    });
    expect(ok).toMatchObject({ status: 'ok', shells: 1 });

    const stranger = await reviewShedStencil(store, {
      today: FRIDAY,
      stencilId: aliceId,
      action: 'reject',
      isModerator: false,
    });
    expect(stranger.status).toBe('error');

    const taken = await reviewShedStencil(store, {
      today: FRIDAY,
      stencilId: aliceId,
      action: 'reject',
      isModerator: true,
    });
    expect(taken.status).toBe('ok');

    const publicList = await listShed(store, {
      today: FRIDAY,
      player: cara,
      isModerator: false,
    });
    expect(publicList.stencils.map((s) => s.username)).toEqual(['bob']);

    const modList = await listShed(store, {
      today: FRIDAY,
      player: cara,
      isModerator: true,
    });
    expect(modList.stencils.some((s) => s.username === 'alice' && s.rejected)).toBe(
      true
    );
    expect(publicList.shellsLeft).toBe(SHED_SHELLS_PER_WEEK);
  });
});

describe('weekend community and spring tides', () => {
  it('uses the most-shelled mark for Saturday and the same mark for Sunday spring tide', async () => {
    const store = createMemoryStore();
    await submitShedStencil(store, {
      today: FRIDAY,
      player: alice,
      width: SHED_WIDTH,
      height: SHED_HEIGHT,
      shape: MARK_A,
      now: 1,
    });
    await submitShedStencil(store, {
      today: FRIDAY,
      player: bob,
      width: SHED_WIDTH,
      height: SHED_HEIGHT,
      shape: MARK_B,
      now: 2,
    });
    const aliceId = stencilIdFor(weekMonday(FRIDAY), alice.userId);
    await leaveShedShell(store, {
      today: FRIDAY,
      stencilId: aliceId,
      player: bob,
    });
    await leaveShedShell(store, {
      today: FRIDAY,
      stencilId: aliceId,
      player: cara,
    });

    const saturday = await dailyPuzzle(store, SATURDAY);
    expect(saturday.special).toMatchObject({
      kind: 'community',
      author: 'alice',
    });
    expect(saturday.puzzle.weekday).toBe('saturday');
    expect(saturday.puzzle.solution.length).toBeGreaterThan(0);
    expect(saturday.puzzle).not.toEqual(generatePuzzle(SATURDAY));

    // Later shells for bob must not unseat the frozen weekend mark.
    const bobId = stencilIdFor(weekMonday(FRIDAY), bob.userId);
    await leaveShedShell(store, { today: FRIDAY, stencilId: bobId, player: alice });
    await leaveShedShell(store, { today: SATURDAY, stencilId: bobId, player: cara });
    const again = await dailyPuzzle(store, SATURDAY);
    expect(again.puzzle).toEqual(saturday.puzzle);
    expect(again.special?.author).toBe('alice');

    const sunday = await dailyPuzzle(store, SUNDAY);
    expect(sunday.special).toMatchObject({ kind: 'spring', author: 'alice' });
    expect(sunday.puzzle.beach.width).toBeGreaterThan(saturday.puzzle.beach.width - 1);
    expect(sunday.puzzle.weekday).toBe('sunday');
    expect(sunday.puzzle).not.toEqual(generatePuzzle(SUNDAY));
    expect(weekdayName(SUNDAY)).toBe('sunday');
  });

  it('falls back to the seeded generator when the shed is empty', async () => {
    const store = createMemoryStore();
    const saturday = await dailyPuzzle(store, SATURDAY);
    expect(saturday.special).toBeUndefined();
    expect(saturday.puzzle).toEqual(generatePuzzle(SATURDAY));
    const sunday = await dailyPuzzle(store, SUNDAY);
    expect(sunday.special).toMatchObject({ kind: 'spring' });
    expect(sunday.special?.author).toBeUndefined();
    expect(sunday.puzzle).toEqual(generatePuzzle(SUNDAY));
  });

  it('skips a rejected mark when choosing the weekend tide', async () => {
    const store = createMemoryStore();
    await submitShedStencil(store, {
      today: FRIDAY,
      player: alice,
      width: SHED_WIDTH,
      height: SHED_HEIGHT,
      shape: MARK_A,
      now: 1,
    });
    await submitShedStencil(store, {
      today: FRIDAY,
      player: bob,
      width: SHED_WIDTH,
      height: SHED_HEIGHT,
      shape: MARK_B,
      now: 2,
    });
    const aliceId = stencilIdFor(weekMonday(FRIDAY), alice.userId);
    await leaveShedShell(store, { today: FRIDAY, stencilId: aliceId, player: bob });
    await reviewShedStencil(store, {
      today: FRIDAY,
      stencilId: aliceId,
      action: 'reject',
      isModerator: true,
    });
    const featured = await featuredShedStencil(store, SATURDAY);
    expect(featured?.username).toBe('bob');
    const built = await communityPuzzleFor(store, SATURDAY, undefined);
    expect(built?.special.author).toBe('bob');
    expect(buildCommunityPuzzle(SATURDAY, featured!, undefined)?.solution.length).toBeGreaterThan(
      0
    );
  });
});

describe('ensureDailyPost', () => {
  it('publishes once, then returns the same post id', async () => {
    const store = createMemoryStore();
    let calls = 0;
    const publish = async () => {
      calls += 1;
      return { id: `t3_post_${calls}` };
    };
    const first = await ensureDailyPostFor(store, publish, FRIDAY, 1_000);
    const second = await ensureDailyPostFor(store, publish, FRIDAY, 1_001);
    expect(first).toEqual({ postId: 't3_post_1', created: true });
    expect(second).toEqual({ postId: 't3_post_1', created: false });
    expect(calls).toBe(1);
    expect(await store.get(keys.post(FRIDAY))).toBe('t3_post_1');
    expect(await store.get(keys.postDate('t3_post_1'))).toBe(FRIDAY);
  });

  it('lets only one of two overlapping callers publish', async () => {
    const store = createMemoryStore();
    let calls = 0;
    let release: (() => void) | undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const publish = async () => {
      calls += 1;
      if (calls === 1) {
        await gate;
      }
      return { id: `t3_race_${calls}` };
    };
    const first = ensureDailyPostFor(store, publish, FRIDAY, 2_000);
    await new Promise((resolve) => setTimeout(resolve, 20));
    const second = ensureDailyPostFor(store, publish, FRIDAY, 2_001);
    release?.();
    const results = await Promise.all([first, second]);
    expect(calls).toBe(1);
    expect(results.map((r) => r.postId).sort()).toEqual(['t3_race_1', 't3_race_1']);
    expect(results.filter((r) => r.created)).toHaveLength(1);
  });

  it('takes over a stale lock so a crashed attempt does not block the day', async () => {
    const store = createMemoryStore();
    await store.hSet(keys.postLocks(), FRIDAY, '1');
    let calls = 0;
    const res = await ensureDailyPostFor(
      store,
      async () => {
        calls += 1;
        return { id: 't3_recovered' };
      },
      FRIDAY,
      1 + 180_000 + 5
    );
    expect(res).toEqual({ postId: 't3_recovered', created: true });
    expect(calls).toBe(1);
  });
});

describe('share text for a community tide', () => {
  it('credits the author in the comment', async () => {
    const store = createMemoryStore();
    await submitShedStencil(store, {
      today: FRIDAY,
      player: alice,
      width: SHED_WIDTH,
      height: SHED_HEIGHT,
      shape: MARK_A,
      now: 1,
    });
    const { shareCommentText, commitTide, prepareShare } = await import('./index');
    const { puzzle, special } = await dailyPuzzle(store, SATURDAY);
    const text = shareCommentText(
      puzzle,
      {
        date: SATURDAY,
        moves: puzzle.par,
        par: puzzle.par,
        stars: 3,
        tides: 1,
        matched: true,
      },
      2,
      { players: 1, onPar: 1, histogram: [] },
      special
    );
    expect(text).toContain('Community mark by u/alice');
    await commitTide(store, {
      date: SATURDAY,
      today: SATURDAY,
      player: bob,
      moves: puzzle.solution.map((m) => ({ ...m })),
      tides: 1,
      now: 3,
    });
    const shared = await prepareShare(store, {
      date: SATURDAY,
      today: SATURDAY,
      player: bob,
    });
    expect(shared.ok).toBe(true);
    if (shared.ok) {
      expect(shared.text).toContain('Community mark by u/alice');
    }
  });
});

// Touch previousUtcDate so a week boundary stays obvious in this file.
it('places Friday in the week that started the previous Monday', () => {
  expect(previousUtcDate(FRIDAY)).toBe('2026-12-03');
});
