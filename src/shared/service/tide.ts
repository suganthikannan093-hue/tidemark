import type {
  CoastlineResponse,
  CoastlineStamp,
  CommitResponse,
  CommunityStats,
  HeritageRock,
  OfficialResult,
  ShellResponse,
  TideSpecial,
} from '../api';
import {
  difficultyForDate,
  generatePuzzle,
  isDateString,
  weekdayName,
  starCount,
  tideMatches,
  tryShovel,
  type Beach,
  type Move,
  type Puzzle,
  type StarCount,
} from '../engine';
import { keys } from './keys';
import { communityPuzzleFor, springSpecial } from './shed';
import type { TideStore } from './store';

/** Seashells each player can leave on other people's stamps per day. */
export const SHELLS_PER_DAY = 3;
const COASTLINE_LIMIT = 40;

type StoredStamp = {
  id: string;
  username: string;
  stars: StarCount;
  moves: number;
  tides: number;
  strokes: Move[];
  at: number;
};

export type Player = { userId: string; username: string };

// ---------------------------------------------------------------------------
// Dates

export function previousUtcDate(date: string): string {
  return addUtcDays(date, -1);
}

export function addUtcDays(date: string, days: number): string {
  const utc = new Date(`${date}T00:00:00Z`);
  utc.setUTCDate(utc.getUTCDate() + days);
  return utc.toISOString().slice(0, 10);
}

/** Inclusive UTC date range, or an empty list if the bounds are inverted. */
export function utcDatesInclusive(from: string, to: string): string[] {
  if (from > to) {
    return [];
  }
  const dates: string[] = [];
  let current = from;
  while (current <= to) {
    dates.push(current);
    const next = addUtcDays(current, 1);
    if (next <= current) {
      break;
    }
    current = next;
  }
  return dates;
}

/** Stable, non-reversible id for a player's stamp on a given day. */
export function stampIdFor(date: string, userId: string): string {
  let hash = 0x811c9dc5;
  const input = `${date}:${userId}`;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return `s${hash.toString(36)}`;
}

// ---------------------------------------------------------------------------
// The daily puzzle

/**
 * Yesterday's most-shelled stamp leaves a rock on today's beach, at the cell of
 * that player's final shovel stroke (clamped to today's beach, never the sea row).
 */
export async function heritageFor(
  store: TideStore,
  date: string
): Promise<HeritageRock | undefined> {
  const yesterday = previousUtcDate(date);
  const [top] = await store.zTop(keys.shells(yesterday), 1);
  if (!top || top.score < 1) {
    return undefined;
  }
  const raw = await store.hGet(keys.stamps(yesterday), top.member);
  if (!raw) {
    return undefined;
  }
  const stamp = JSON.parse(raw) as StoredStamp;
  const last = stamp.strokes[stamp.strokes.length - 1];
  if (!last) {
    return undefined;
  }
  const { width, height } = difficultyForDate(date);
  return {
    x: Math.max(0, Math.min(last.x, width - 1)),
    y: Math.max(0, Math.min(last.y, height - 2)),
    from: stamp.username,
    shells: top.score,
    sourceDate: yesterday,
  };
}

/**
 * The puzzle for a date is generated once, with any heritage rock, and frozen in
 * the store, so every player and every later request sees exactly the same beach.
 */
export async function dailyPuzzle(
  store: TideStore,
  date: string
): Promise<{
  puzzle: Puzzle;
  heritage: HeritageRock | undefined;
  special: TideSpecial | undefined;
}> {
  const cached = await store.hGet(keys.puzzles(), date);
  if (cached) {
    const heritageRaw = await store.get(keys.heritage(date));
    const specialRaw = await store.get(keys.special(date));
    return {
      puzzle: JSON.parse(cached) as Puzzle,
      heritage: heritageRaw
        ? (JSON.parse(heritageRaw) as HeritageRock)
        : undefined,
      special: specialRaw
        ? (JSON.parse(specialRaw) as TideSpecial)
        : inferredSpecial(date),
    };
  }
  const heritage = await heritageFor(store, date);
  const community = await communityPuzzleFor(
    store,
    date,
    heritage ? { x: heritage.x, y: heritage.y } : undefined
  );
  const puzzle = community
    ? community.puzzle
    : generatePuzzle(
        date,
        heritage ? { heritageRocks: [{ x: heritage.x, y: heritage.y }] } : {}
      );
  const special = community
    ? community.special
    : weekdayName(date) === 'sunday'
      ? springSpecial()
      : undefined;
  const won = await store.hSetNX(keys.puzzles(), date, JSON.stringify(puzzle));
  if (!won) {
    return dailyPuzzle(store, date);
  }
  if (heritage) {
    await store.set(keys.heritage(date), JSON.stringify(heritage));
  }
  if (special) {
    await store.set(keys.special(date), JSON.stringify(special));
  }
  return { puzzle, heritage, special };
}

function inferredSpecial(date: string): TideSpecial | undefined {
  // Older frozen Sundays have no special key; still present as a spring tide.
  return weekdayName(date) === 'sunday' ? springSpecial() : undefined;
}

/** The solution never leaves the server. */
export function publicPuzzle(puzzle: Puzzle): Puzzle {
  return { ...puzzle, solution: [] };
}

// ---------------------------------------------------------------------------
// Community stats and streaks

export async function communityStats(
  store: TideStore,
  date: string,
  par: number
): Promise<CommunityStats> {
  const hist = await store.hGetAll(keys.hist(date));
  const histogram = Object.entries(hist)
    .map(([moves, count]) => ({
      moves: Number(moves),
      count: parseInt(count, 10) || 0,
    }))
    .filter((row) => Number.isFinite(row.moves) && row.count > 0)
    .sort((a, b) => a.moves - b.moves);
  const players = histogram.reduce((sum, row) => sum + row.count, 0);
  const onPar = histogram
    .filter((row) => row.moves <= par)
    .reduce((sum, row) => sum + row.count, 0);
  return { players, onPar, histogram };
}

export async function readStreak(
  store: TideStore,
  userId: string,
  today: string
): Promise<{ streak: number; bestStreak: number }> {
  const [streakRaw, bestRaw, last] = await Promise.all([
    store.get(keys.streak(userId)),
    store.get(keys.best(userId)),
    store.get(keys.last(userId)),
  ]);
  const stored = parseInt(streakRaw ?? '0', 10) || 0;
  const alive = last === today || last === previousUtcDate(today);
  return {
    streak: alive ? stored : 0,
    bestStreak: parseInt(bestRaw ?? '0', 10) || 0,
  };
}

async function bumpStreak(
  store: TideStore,
  userId: string,
  date: string
): Promise<{ streak: number; bestStreak: number }> {
  const last = await store.get(keys.last(userId));
  const current =
    parseInt((await store.get(keys.streak(userId))) ?? '0', 10) || 0;
  let streak = 1;
  if (last === date) {
    streak = Math.max(1, current);
  } else if (last === previousUtcDate(date)) {
    streak = current + 1;
  }
  const best = Math.max(
    streak,
    parseInt((await store.get(keys.best(userId))) ?? '0', 10) || 0
  );
  await store.set(keys.streak(userId), String(streak));
  await store.set(keys.best(userId), String(best));
  await store.set(keys.last(userId), date);
  return { streak, bestStreak: best };
}

// ---------------------------------------------------------------------------
// Commit: the first matching tide of the day becomes the official result

function isMoveList(value: unknown): value is Move[] {
  return (
    Array.isArray(value) &&
    value.every((m: unknown) => {
      if (typeof m !== 'object' || m === null) {
        return false;
      }
      const move = m as Record<string, unknown>;
      return (
        Number.isInteger(move.x) &&
        Number.isInteger(move.y) &&
        (move.action === 'dig' || move.action === 'raise')
      );
    })
  );
}

/** Replays strokes with the same legality rules as the client. */
export function replayStrokes(
  beach: Beach,
  moves: readonly Move[]
): Beach | undefined {
  let next = beach;
  for (const move of moves) {
    const result = tryShovel(next, move.x, move.y, move.action);
    if (!result.ok) {
      return undefined;
    }
    next = result.beach;
  }
  return next;
}

export async function commitTide(
  store: TideStore,
  input: {
    date: string;
    today: string;
    player: Player;
    moves: unknown;
    tides: unknown;
    now: number;
  }
): Promise<CommitResponse> {
  const { date, today, player } = input;
  const reject = (message: string): CommitResponse => ({
    type: 'commit',
    status: 'rejected',
    message,
  });
  if (!isDateString(date)) {
    return reject('That is not a tide date.');
  }
  if (date !== today) {
    return reject(
      'This tide has gone out. Today\u2019s tide is in the newest post.'
    );
  }
  const { puzzle } = await dailyPuzzle(store, date);

  const existing = await store.hGet(keys.commits(date), player.userId);
  if (existing) {
    const result = JSON.parse(existing) as OfficialResult;
    const streaks = await readStreak(store, player.userId, today);
    const stats = await communityStats(store, date, puzzle.par);
    return { type: 'commit', status: 'already', result, ...streaks, stats };
  }

  if (!isMoveList(input.moves)) {
    return reject('Those shovel strokes could not be read.');
  }
  const moves = input.moves.map((m) => ({ x: m.x, y: m.y, action: m.action }));
  if (moves.length > puzzle.budget) {
    return reject('That is more strokes than today\u2019s shovel allows.');
  }
  const finalBeach = replayStrokes(puzzle.beach, moves);
  if (!finalBeach) {
    return reject(
      'One of those strokes is not possible on today\u2019s beach.'
    );
  }
  if (!tideMatches(finalBeach, puzzle.stencil)) {
    return reject('The tide does not match today\u2019s mark.');
  }

  const tides =
    typeof input.tides === 'number' && Number.isInteger(input.tides)
      ? Math.max(1, Math.min(99, input.tides))
      : 1;
  const stars = starCount(moves.length, puzzle.par, puzzle.budget, true);
  const result: OfficialResult = {
    date,
    moves: moves.length,
    par: puzzle.par,
    stars,
    tides,
    matched: true,
  };

  const won = await store.hSetNX(
    keys.commits(date),
    player.userId,
    JSON.stringify(result)
  );
  if (!won) {
    return commitTide(store, input);
  }

  const stampId = stampIdFor(date, player.userId);
  const stamp: StoredStamp = {
    id: stampId,
    username: player.username,
    stars,
    moves: moves.length,
    tides,
    strokes: moves,
    at: input.now,
  };
  await store.hSet(keys.stamps(date), stampId, JSON.stringify(stamp));
  await store.zAdd(keys.recent(date), stampId, input.now);
  await store.hIncrBy(keys.hist(date), String(moves.length), 1);
  const streaks = await bumpStreak(store, player.userId, date);
  const stats = await communityStats(store, date, puzzle.par);
  return { type: 'commit', status: 'accepted', result, ...streaks, stats };
}

// ---------------------------------------------------------------------------
// The Community Coastline

export async function coastline(
  store: TideStore,
  date: string,
  viewer: Player | undefined
): Promise<CoastlineResponse> {
  const recent = await store.zTop(keys.recent(date), COASTLINE_LIMIT);
  const topShelled = await store.zTop(keys.shells(date), 10);
  const ids = new Set<string>([
    ...topShelled.map((m) => m.member),
    ...recent.map((m) => m.member),
  ]);
  const mineId = viewer ? stampIdFor(date, viewer.userId) : undefined;
  if (mineId) {
    ids.add(mineId);
  }
  const given = viewer
    ? await store.hGetAll(keys.shelled(date, viewer.userId))
    : {};

  const stamps: CoastlineStamp[] = [];
  for (const id of ids) {
    const raw = await store.hGet(keys.stamps(date), id);
    if (!raw) {
      continue;
    }
    const stored = JSON.parse(raw) as StoredStamp;
    const shells = (await store.zScore(keys.shells(date), id)) ?? 0;
    stamps.push({
      id,
      username: stored.username,
      stars: stored.stars,
      moves: stored.moves,
      tides: stored.tides,
      strokes: stored.strokes,
      shells,
      mine: id === mineId,
      shelledByMe: given[id] === '1',
    });
  }
  const order = new Map(recent.map((m) => [m.member, m.score]));
  stamps.sort(
    (a, b) =>
      b.shells - a.shells || (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0)
  );
  const total = Object.keys(await store.hGetAll(keys.commits(date))).length;
  return {
    type: 'coastline',
    date,
    stamps,
    shellsLeft: viewer
      ? Math.max(0, SHELLS_PER_DAY - Object.keys(given).length)
      : 0,
    total,
  };
}

export async function leaveShell(
  store: TideStore,
  input: { date: string; today: string; stampId: string; player: Player }
): Promise<ShellResponse> {
  const { date, today, stampId, player } = input;
  const fail = (message: string): ShellResponse => ({
    type: 'shell',
    status: 'error',
    message,
  });
  if (date !== today) {
    return fail('Shells can only be left on today\u2019s coastline.');
  }
  const raw = await store.hGet(keys.stamps(date), stampId);
  if (!raw) {
    return fail('That stamp has washed away.');
  }
  if (stampId === stampIdFor(date, player.userId)) {
    return fail('Leave your shells on someone else\u2019s stamp.');
  }
  const givenKey = keys.shelled(date, player.userId);
  const given = await store.hGetAll(givenKey);
  if (given[stampId] === '1') {
    return fail('You already left a shell there.');
  }
  if (Object.keys(given).length >= SHELLS_PER_DAY) {
    return fail('Your shells are all given for today.');
  }
  const wrote = await store.hSetNX(givenKey, stampId, '1');
  if (!wrote) {
    return fail('You already left a shell there.');
  }
  const shells = await store.zIncrBy(keys.shells(date), stampId, 1);
  const shellsLeft = Math.max(
    0,
    SHELLS_PER_DAY - Object.keys(given).length - 1
  );
  return { type: 'shell', status: 'ok', stampId, shells, shellsLeft };
}

// ---------------------------------------------------------------------------
// Sharing

const WET_EMOJI = '\u{1F7E6}';
const SAND_EMOJI = '\u{1F7E8}';

/** User flair text for a recorded streak. Must not contain a comma. */
export function streakFlairText(streak: number): string {
  if (streak <= 1) return 'Tidemark \u00b7 first tide';
  return `Tidemark \u00b7 ${streak}-day streak`;
}

/** Reddit-markdown comment text for an official result. Shows the mark, never the strokes. */
export function shareCommentText(
  puzzle: Puzzle,
  result: OfficialResult,
  streak: number,
  stats: CommunityStats,
  special?: TideSpecial
): string {
  const stars =
    '\u2726'.repeat(result.stars) + '\u2727'.repeat(3 - result.stars);
  const tides = result.tides === 1 ? 'first tide' : `tide ${result.tides}`;
  const rows: string[] = [];
  for (let y = 0; y < puzzle.stencil.height; y += 1) {
    let row = '';
    for (let x = 0; x < puzzle.stencil.width; x += 1) {
      row += puzzle.stencil.wet[y * puzzle.stencil.width + x]
        ? WET_EMOJI
        : SAND_EMOJI;
    }
    rows.push(row);
  }
  const lines = [
    `**Tidemark \u00b7 ${prettyDate(result.date)}** ${stars}`,
    '',
    `${result.moves} shovel${result.moves === 1 ? '' : 's'} (par ${result.par}) \u00b7 drawn on the ${tides}` +
      (streak > 1 ? ` \u00b7 ${streak}-day streak` : ''),
    '',
    rows.join('  \n'),
  ];
  if (special?.kind === 'community' && special.author) {
    lines.splice(1, 0, `Community mark by u/${special.author}`);
  } else if (special?.kind === 'spring') {
    const credit = special.author
      ? `Spring tide \u00b7 community mark by u/${special.author}`
      : 'Sunday spring tide';
    lines.splice(1, 0, credit);
  }
  if (stats.players > 1) {
    lines.push(
      '',
      `^(${stats.players} tides called today, ${stats.onPar} on par)`
    );
  }
  return lines.join('\n');
}

export async function prepareShare(
  store: TideStore,
  input: { date: string; today: string; player: Player }
): Promise<{ ok: true; text: string } | { ok: false; message: string }> {
  const raw = await store.hGet(keys.commits(input.date), input.player.userId);
  if (!raw) {
    return {
      ok: false,
      message: 'Draw today\u2019s mark first, then share it.',
    };
  }
  const first = await store.hSetNX(
    keys.shared(input.date),
    input.player.userId,
    '1'
  );
  if (!first) {
    return { ok: false, message: 'You already shared today\u2019s tide.' };
  }
  const result = JSON.parse(raw) as OfficialResult;
  const { puzzle, special } = await dailyPuzzle(store, input.date);
  const { streak } = await readStreak(store, input.player.userId, input.today);
  const stats = await communityStats(store, input.date, puzzle.par);
  return { ok: true, text: shareCommentText(puzzle, result, streak, stats, special) };
}

/** Lets a player try again if Reddit refused the comment. */
export async function undoShare(
  store: TideStore,
  date: string,
  userId: string
): Promise<void> {
  await store.hDel(keys.shared(date), userId);
}

export function prettyDate(date: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  }).format(new Date(`${date}T00:00:00Z`));
}

// ---------------------------------------------------------------------------
// Init

export async function initView(
  store: TideStore,
  input: { date: string; today: string; player: Player | undefined }
) {
  const { date, today, player } = input;
  const { puzzle, heritage, special } = await dailyPuzzle(store, date);
  let official: OfficialResult | undefined;
  let streaks = { streak: 0, bestStreak: 0 };
  let shared = false;
  if (player) {
    const raw = await store.hGet(keys.commits(date), player.userId);
    official = raw ? (JSON.parse(raw) as OfficialResult) : undefined;
    streaks = await readStreak(store, player.userId, today);
    shared = (await store.hGet(keys.shared(date), player.userId)) === '1';
  }
  const stats = await communityStats(store, date, puzzle.par);
  return {
    puzzle: publicPuzzle(puzzle),
    heritage,
    official,
    ...streaks,
    shared,
    stats,
    special,
    isToday: date === today,
  };
}
