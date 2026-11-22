import { previousDate, type Move } from './demoDates';
import { commitTide, dailyPuzzle, leaveShell, stampIdFor, type TideStore } from '../src/shared/service';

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
