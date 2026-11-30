import { previousDate, type Move } from './demoDates';
import {
  SHED_HEIGHT,
  SHED_WIDTH,
  commitTide,
  dailyPuzzle,
  leaveShedShell,
  leaveShell,
  stampIdFor,
  submitShedStencil,
  type TideStore,
} from '../src/shared/service';
import type { Point } from '../src/shared/engine';

/**
 * Preview only: fills the local beach with sample players so the coastline,
 * stats, and heritage rock can be seen without Reddit. Never shipped.
 */
const SAMPLE = ['sample_gull', 'sample_crab', 'sample_tern', 'sample_kelp', 'sample_wrack', 'sample_dune'];

function variant(base: readonly Move[], extraPairs: number, beachWidth: number, avoid: Set<string>): Move[] {
  const moves = base.map((m) => ({ ...m }));
  let added = 0;
  for (let y = 0; added < extraPairs && y < 3; y += 1) {
    for (let x = beachWidth - 1; added < extraPairs && x >= 0; x -= 1) {
      const key = `${x},${y}`;
      if (avoid.has(key)) continue;
      moves.push({ x, y, action: 'dig' }, { x, y, action: 'raise' });
      avoid.add(key);
      added += 1;
    }
  }
  return moves;
}

export async function seedCommunity(store: TideStore, date: string, withYesterday: boolean) {
  const days = withYesterday ? [previousDate(date), date] : [date];
  for (const day of days) {
    const { puzzle } = await dailyPuzzle(store, day);
    const avoid = new Set<string>();
    for (const cell of puzzle.beach.cells) {
      if (cell.kind === 'rock' || cell.height === 'low' || puzzle.stencil.wet[cell.y * puzzle.beach.width + cell.x]) {
        avoid.add(`${cell.x},${cell.y}`);
      }
    }
    const players = day === date ? SAMPLE.slice(0, 5) : SAMPLE;
    for (const [i, name] of players.entries()) {
      const extra = [0, 1, 0, 2, 1, 0][i] ?? 0;
      const moves = [...variant(puzzle.solution, extra, puzzle.beach.width, avoid)];
      if (i % 2 === 1) moves.reverse();
      await commitTide(store, {
        date: day,
        today: day,
        player: { userId: `t2_${name}`, username: name },
        moves: extra === 0 && i % 2 === 1 ? [...puzzle.solution].reverse() : moves,
        tides: (i % 3) + 1,
        now: i,
      });
    }
    const target = players[0] ?? 'sample_gull';
    for (const giver of players.slice(1)) {
      await leaveShell(store, {
        date: day,
        today: day,
        stampId: stampIdFor(day, `t2_${target}`),
        player: { userId: `t2_${giver}`, username: giver },
      });
    }
    const second = players[2] ?? 'sample_tern';
    await leaveShell(store, {
      date: day,
      today: day,
      stampId: stampIdFor(day, `t2_${second}`),
      player: { userId: `t2_${target}`, username: target },
    });
  }
}

const SHED_MARKS: { name: string; shape: Point[] }[] = [
  {
    name: 'sample_gull',
    shape: [
      { x: 3, y: 7 },
      { x: 4, y: 7 },
      { x: 5, y: 7 },
      { x: 4, y: 6 },
      { x: 4, y: 5 },
    ],
  },
  {
    name: 'sample_crab',
    shape: [
      { x: 1, y: 7 },
      { x: 2, y: 7 },
      { x: 1, y: 6 },
      { x: 2, y: 6 },
      { x: 2, y: 5 },
      { x: 3, y: 5 },
    ],
  },
  {
    name: 'sample_tern',
    shape: [
      { x: 4, y: 7 },
      { x: 5, y: 7 },
      { x: 6, y: 7 },
      { x: 5, y: 6 },
      { x: 6, y: 6 },
      { x: 5, y: 5 },
    ],
  },
];

/**
 * Preview only: hangs a few sample marks in the week of `date` so the
 * Stencil Shed and weekend tides can be seen without Reddit.
 */
export async function seedShed(store: TideStore, date: string) {
  // Submissions are only accepted Mon–Fri, so use Friday of this week when
  // the preview date itself is a weekend.
  const utc = new Date(`${date}T00:00:00Z`);
  const day = utc.getUTCDay();
  const friday = new Date(utc);
  if (day === 0) {
    friday.setUTCDate(friday.getUTCDate() - 2);
  } else if (day === 6) {
    friday.setUTCDate(friday.getUTCDate() - 1);
  } else if (day !== 5) {
    friday.setUTCDate(friday.getUTCDate() + (5 - day));
  }
  const submitOn = friday.toISOString().slice(0, 10);
  const ids: string[] = [];
  for (const [i, mark] of SHED_MARKS.entries()) {
    const res = await submitShedStencil(store, {
      today: submitOn,
      player: { userId: `t2_${mark.name}`, username: mark.name },
      width: SHED_WIDTH,
      height: SHED_HEIGHT,
      shape: mark.shape,
      now: i + 1,
    });
    if (res.status === 'ok') {
      ids.push(res.stencil.id);
    }
  }
  const top = ids[0];
  if (top) {
    for (const giver of SHED_MARKS.slice(1)) {
      await leaveShedShell(store, {
        today: submitOn,
        stencilId: top,
        player: { userId: `t2_${giver.name}`, username: giver.name },
      });
    }
  }
}
