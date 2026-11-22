import { describe, expect, it } from 'vitest';
import { generatePuzzle, type Move } from '../engine';
import {
  coastline,
  commitTide,
  streakFlairText,
  createMemoryStore,
  dailyPuzzle,
  initView,
  keys,
  leaveShell,
  prepareShare,
  previousUtcDate,
  SHELLS_PER_DAY,
  stampIdFor,
  undoShare,
} from './index';

const DAY = '2026-11-23';
const NEXT = '2026-11-24';
const alice = { userId: 't2_alice', username: 'alice' };
const bob = { userId: 't2_bob', username: 'bob' };
const cara = { userId: 't2_cara', username: 'cara' };

async function solve(
  store: ReturnType<typeof createMemoryStore>,
  date: string
) {
  const { puzzle } = await dailyPuzzle(store, date);
  return puzzle.solution.map((m) => ({ ...m }));
}

describe('daily puzzle', () => {
  it('is frozen on first request and matches the seeded generator', async () => {
    const store = createMemoryStore();
    const first = await dailyPuzzle(store, DAY);
    const again = await dailyPuzzle(store, DAY);
    expect(again.puzzle).toEqual(first.puzzle);
    expect(first.puzzle).toEqual(generatePuzzle(DAY));
    expect(first.heritage).toBeUndefined();
  });

  it('never sends the solution to the client', async () => {
    const store = createMemoryStore();
    const view = await initView(store, {
      date: DAY,
      today: DAY,
      player: alice,
    });
    expect(view.puzzle.solution).toEqual([]);
    expect(view.isToday).toBe(true);
  });

  it('marks older posts as archive practice', async () => {
    const store = createMemoryStore();
    const view = await initView(store, {
      date: previousUtcDate(DAY),
      today: DAY,
      player: alice,
    });
    expect(view.isToday).toBe(false);
  });
});

describe('commit', () => {
  it('accepts the first matching tide, records stats, stamp and streak', async () => {
    const store = createMemoryStore();
    const moves = await solve(store, DAY);
    const res = await commitTide(store, {
      date: DAY,
      today: DAY,
      player: alice,
      moves,
      tides: 2,
      now: 1,
    });
    expect(res.status).toBe('accepted');
    if (res.status === 'rejected') return;
    expect(res.result.stars).toBe(3);
    expect(res.result.tides).toBe(2);
    expect(res.streak).toBe(1);
    expect(res.stats.players).toBe(1);
    expect(res.stats.onPar).toBe(1);
    const again = await commitTide(store, {
      date: DAY,
      today: DAY,
      player: alice,
      moves: [],
      tides: 1,
      now: 2,
    });
    expect(again.status).toBe('already');
  });

  it('rejects a tide that does not match, illegal strokes, and archive dates', async () => {
    const store = createMemoryStore();
    const moves = await solve(store, DAY);
    const miss = await commitTide(store, {
      date: DAY,
      today: DAY,
      player: alice,
      moves: moves.slice(1),
      tides: 1,
      now: 1,
    });
    expect(miss.status).toBe('rejected');
    const first = moves[0] as Move;
    const doubled = await commitTide(store, {
      date: DAY,
      today: DAY,
      player: alice,
      moves: [first, first, ...moves.slice(1)],
      tides: 1,
      now: 1,
    });
    expect(doubled.status).toBe('rejected');
    const junk = await commitTide(store, {
      date: DAY,
      today: DAY,
      player: alice,
      moves: [{ x: 'a' }],
      tides: 1,
      now: 1,
    });
    expect(junk.status).toBe('rejected');
    const old = await commitTide(store, {
      date: DAY,
      today: NEXT,
      player: alice,
      moves,
      tides: 1,
      now: 1,
    });
    expect(old.status).toBe('rejected');
  });

  it('continues a streak on consecutive days and resets after a gap', async () => {
    const store = createMemoryStore();
    const d1 = await commitTide(store, {
      date: DAY,
      today: DAY,
      player: alice,
      moves: await solve(store, DAY),
      tides: 1,
      now: 1,
    });
    const d2 = await commitTide(store, {
      date: NEXT,
      today: NEXT,
      player: alice,
      moves: await solve(store, NEXT),
      tides: 1,
      now: 2,
    });
    expect(d1.status !== 'rejected' && d1.streak).toBe(1);
    expect(d2.status !== 'rejected' && d2.streak).toBe(2);
    const later = '2026-11-27';
    const view = await initView(store, {
      date: later,
      today: later,
      player: alice,
    });
    expect(view.streak).toBe(0);
    expect(view.bestStreak).toBe(2);
  });
});

describe('community coastline', () => {
  it('lists stamps, limits shells per day, and forbids self-shelling', async () => {
    const store = createMemoryStore();
    const moves = await solve(store, DAY);
    for (const [i, p] of [alice, bob, cara].entries()) {
      await commitTide(store, {
        date: DAY,
        today: DAY,
        player: p,
        moves,
        tides: 1,
        now: i,
      });
    }
    const aliceStamp = stampIdFor(DAY, alice.userId);
    const self = await leaveShell(store, {
      date: DAY,
      today: DAY,
      stampId: aliceStamp,
      player: alice,
    });
    expect(self.status).toBe('error');
    const ok = await leaveShell(store, {
      date: DAY,
      today: DAY,
      stampId: aliceStamp,
      player: bob,
    });
    expect(ok).toMatchObject({
      status: 'ok',
      shells: 1,
      shellsLeft: SHELLS_PER_DAY - 1,
    });
    const twice = await leaveShell(store, {
      date: DAY,
      today: DAY,
      stampId: aliceStamp,
      player: bob,
    });
    expect(twice.status).toBe('error');

    const view = await coastline(store, DAY, bob);
    expect(view.total).toBe(3);
    expect(view.stamps[0]?.id).toBe(aliceStamp);
    expect(view.stamps[0]?.shelledByMe).toBe(true);
    expect(view.stamps.find((s) => s.mine)?.username).toBe('bob');
    expect(view.shellsLeft).toBe(SHELLS_PER_DAY - 1);
    expect(JSON.stringify(view)).not.toContain('t2_');
  });

  it('turns yesterday\u2019s most-shelled stamp into a rock on today\u2019s beach', async () => {
    const store = createMemoryStore();
    const moves = await solve(store, DAY);
    await commitTide(store, {
      date: DAY,
      today: DAY,
      player: alice,
      moves,
      tides: 1,
      now: 1,
    });
    await commitTide(store, {
      date: DAY,
      today: DAY,
      player: bob,
      moves,
      tides: 1,
      now: 2,
    });
    await leaveShell(store, {
      date: DAY,
      today: DAY,
      stampId: stampIdFor(DAY, alice.userId),
      player: bob,
    });

    const { puzzle, heritage } = await dailyPuzzle(store, NEXT);
    expect(heritage).toMatchObject({
      from: 'alice',
      shells: 1,
      sourceDate: DAY,
    });
    if (!heritage) return;
    const cell =
      puzzle.beach.cells[heritage.y * puzzle.beach.width + heritage.x];
    expect(cell?.kind).toBe('rock');
    expect(heritage.y).toBeLessThan(puzzle.beach.height - 1);
    expect(puzzle.solution.length).toBeGreaterThan(0);
    expect(await store.get(keys.heritage(NEXT))).toBeTruthy();
  });

  it('stays solvable across a month of heritage rocks', async () => {
    const store = createMemoryStore();
    let date = '2026-12-01';
    for (let i = 0; i < 31; i += 1) {
      const { puzzle } = await dailyPuzzle(store, date);
      const moves = puzzle.solution.map((m) => ({ ...m }));
      const a = await commitTide(store, {
        date,
        today: date,
        player: alice,
        moves,
        tides: 1,
        now: i,
      });
      expect(a.status).toBe('accepted');
      await commitTide(store, {
        date,
        today: date,
        player: bob,
        moves,
        tides: 1,
        now: i,
      });
      await leaveShell(store, {
        date,
        today: date,
        stampId: stampIdFor(date, alice.userId),
        player: bob,
      });
      const next = new Date(`${date}T00:00:00Z`);
      next.setUTCDate(next.getUTCDate() + 1);
      date = next.toISOString().slice(0, 10);
    }
  });
});

describe('share as a comment', () => {
  it('needs an official tide, builds the text on the server, and shares once', async () => {
    const store = createMemoryStore();
    const early = await prepareShare(store, {
      date: DAY,
      today: DAY,
      player: alice,
    });
    expect(early.ok).toBe(false);
    await commitTide(store, {
      date: DAY,
      today: DAY,
      player: alice,
      moves: await solve(store, DAY),
      tides: 1,
      now: 1,
    });
    const shared = await prepareShare(store, {
      date: DAY,
      today: DAY,
      player: alice,
    });
    expect(shared.ok).toBe(true);
    if (!shared.ok) return;
    expect(shared.text).toContain('Tidemark');
    expect(shared.text).toContain('first tide');
    expect(shared.text).toContain('\u{1F7E6}');
    const again = await prepareShare(store, {
      date: DAY,
      today: DAY,
      player: alice,
    });
    expect(again.ok).toBe(false);
    await undoShare(store, DAY, alice.userId);
    expect(
      (await prepareShare(store, { date: DAY, today: DAY, player: alice })).ok
    ).toBe(true);
  });
});

describe('streak flair', () => {
  it('names the first tide, then the day count, and never uses a comma', () => {
    expect(streakFlairText(1)).toBe('Tidemark · first tide');
    expect(streakFlairText(3)).toBe('Tidemark · 3-day streak');
    expect(streakFlairText(0)).not.toContain(',');
    expect(streakFlairText(12)).not.toContain(',');
  });
});
