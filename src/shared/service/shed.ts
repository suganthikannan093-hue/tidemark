import type {
  ReviewShedResponse,
  ShedResponse,
  ShedStencil,
  ShellResponse,
  SubmitShedResponse,
  TideSpecial,
} from '../api';
import {
  difficultyForDate,
  isDateString,
  stencilFromPoints,
  validateUgc,
  weekdayIndex,
  weekdayName,
  type Point,
  type Puzzle,
} from '../engine';
import { keys } from './keys';
import type { TideStore } from './store';
import type { Player } from './tide';

/** Seashells each player can leave on other people's shed marks per week. */
export const SHED_SHELLS_PER_WEEK = 3;

/** The board players draw on. Small enough for a phone; padded onto weekend beaches. */
export const SHED_WIDTH = 8;
export const SHED_HEIGHT = 8;

/** Reserved hash field on shed:{week}:byUser, used to freeze the weekend mark. */
const FEATURED_FIELD = '*featured';

export type StoredShedStencil = {
  id: string;
  userId: string;
  username: string;
  width: number;
  height: number;
  shape: Point[];
  par: number;
  at: number;
};

/**
 * Monday (UTC) of the week that contains `date`. Weeks run Monday–Sunday,
 * so Saturday and Sunday share Friday's shed.
 */
export function weekMonday(date: string): string {
  const utc = new Date(`${date}T00:00:00Z`);
  const day = utc.getUTCDay();
  const diff = day === 0 ? -6 : 1 - day;
  utc.setUTCDate(utc.getUTCDate() + diff);
  return utc.toISOString().slice(0, 10);
}

/** New marks are accepted Monday–Friday UTC. */
export function shedAcceptsSubmissions(date: string): boolean {
  const day = weekdayIndex(date);
  return day >= 1 && day <= 5;
}

export function stencilIdFor(week: string, userId: string): string {
  let hash = 0x811c9dc5;
  const input = `shed:${week}:${userId}`;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return `m${hash.toString(36)}`;
}

function isPointList(value: unknown): value is Point[] {
  return (
    Array.isArray(value) &&
    value.every((p: unknown) => {
      if (typeof p !== 'object' || p === null) {
        return false;
      }
      const point = p as Record<string, unknown>;
      return Number.isInteger(point.x) && Number.isInteger(point.y);
    })
  );
}

/**
 * Place an 8×8 shed mark onto a larger weekend beach: align to the sea
 * (bottom) and centre horizontally.
 */
export function placeShapeOnBoard(
  shape: readonly Point[],
  srcWidth: number,
  srcHeight: number,
  destWidth: number,
  destHeight: number
): Point[] | undefined {
  if (shape.length === 0 || srcWidth > destWidth || srcHeight > destHeight) {
    return undefined;
  }
  const minX = Math.min(...shape.map((p) => p.x));
  const maxX = Math.max(...shape.map((p) => p.x));
  if (!Number.isFinite(minX) || !Number.isFinite(maxX)) {
    return undefined;
  }
  const boxWidth = maxX - minX + 1;
  const offsetX = Math.floor((destWidth - boxWidth) / 2) - minX;
  const offsetY = destHeight - srcHeight;
  const placed: Point[] = [];
  for (const point of shape) {
    const x = point.x + offsetX;
    const y = point.y + offsetY;
    if (x < 0 || y < 0 || x >= destWidth || y >= destHeight) {
      return undefined;
    }
    placed.push({ x, y });
  }
  return placed;
}

export async function submitShedStencil(
  store: TideStore,
  input: {
    today: string;
    player: Player;
    width: unknown;
    height: unknown;
    shape: unknown;
    now: number;
  }
): Promise<SubmitShedResponse> {
  const fail = (message: string): SubmitShedResponse => ({
    type: 'shed-submit',
    status: 'error',
    message,
  });
  if (!isDateString(input.today)) {
    return fail('That is not a tide date.');
  }
  if (!shedAcceptsSubmissions(input.today)) {
    return fail(
      'The shed takes new marks Monday to Friday. Shell the ones you like for the weekend tide.'
    );
  }
  if (input.width !== SHED_WIDTH || input.height !== SHED_HEIGHT) {
    return fail(`Draw your mark on the ${SHED_WIDTH}\u00d7${SHED_HEIGHT} shed board.`);
  }
  if (!isPointList(input.shape)) {
    return fail('That mark could not be read.');
  }
  const shape = input.shape.map((p) => ({ x: p.x, y: p.y }));
  const validated = validateUgc({
    width: SHED_WIDTH,
    height: SHED_HEIGHT,
    shape,
  });
  if (!validated.ok) {
    return fail(validated.reason);
  }

  const week = weekMonday(input.today);
  const id = stencilIdFor(week, input.player.userId);
  const claimed = await store.hSetNX(keys.shedByUser(week), input.player.userId, id);
  if (!claimed) {
    return fail('You already hung a mark in this week\u2019s shed.');
  }

  const stored: StoredShedStencil = {
    id,
    userId: input.player.userId,
    username: input.player.username,
    width: SHED_WIDTH,
    height: SHED_HEIGHT,
    shape,
    par: validated.par,
    at: input.now,
  };
  await store.hSet(keys.shedStencils(week), id, JSON.stringify(stored));
  await store.zAdd(keys.shedQueue(week), id, input.now);
  return {
    type: 'shed-submit',
    status: 'ok',
    stencil: toPublicStencil(stored, {
      shells: 0,
      mine: true,
      shelledByMe: false,
      featured: false,
    }),
  };
}

export async function listShed(
  store: TideStore,
  input: { today: string; player: Player | undefined; isModerator: boolean }
): Promise<ShedResponse> {
  const week = weekMonday(input.today);
  const queued = await store.zTop(keys.shedQueue(week), 80);
  const featuredId =
    (await store.get(keys.shedFeatured(week))) ??
    (await store.hGet(keys.shedByUser(week), FEATURED_FIELD)) ??
    '';
  const rejected = await store.hGetAll(keys.shedRejected(week));
  const given = input.player
    ? await store.hGetAll(keys.shedShelled(week, input.player.userId))
    : {};
  const mineId = input.player
    ? await store.hGet(keys.shedByUser(week), input.player.userId)
    : undefined;

  const stencils: ShedStencil[] = [];
  for (const row of queued) {
    const raw = await store.hGet(keys.shedStencils(week), row.member);
    if (!raw) {
      continue;
    }
    const stored = JSON.parse(raw) as StoredShedStencil;
    const isMine = stored.id === mineId;
    const isRejected = rejected[stored.id] !== undefined;
    if (isRejected && !isMine && !input.isModerator) {
      continue;
    }
    const shells = (await store.zScore(keys.shedShells(week), stored.id)) ?? 0;
    stencils.push(
      toPublicStencil(stored, {
        shells,
        mine: isMine,
        shelledByMe: given[stored.id] === '1',
        featured: stored.id === featuredId,
        rejected: isRejected,
      })
    );
  }
  stencils.sort(
    (a, b) =>
      Number(b.featured) - Number(a.featured) ||
      b.shells - a.shells ||
      a.username.localeCompare(b.username)
  );

  return {
    type: 'shed',
    week,
    today: input.today,
    canSubmit: shedAcceptsSubmissions(input.today) && !mineId,
    submitted: Boolean(mineId),
    shellsLeft: input.player
      ? Math.max(0, SHED_SHELLS_PER_WEEK - Object.keys(given).length)
      : 0,
    stencils,
    isModerator: input.isModerator,
  };
}

export async function leaveShedShell(
  store: TideStore,
  input: { today: string; stencilId: string; player: Player }
): Promise<ShellResponse> {
  const fail = (message: string): ShellResponse => ({
    type: 'shell',
    status: 'error',
    message,
  });
  if (!isDateString(input.today)) {
    return fail('That is not a tide date.');
  }
  const week = weekMonday(input.today);
  const raw = await store.hGet(keys.shedStencils(week), input.stencilId);
  if (!raw) {
    return fail('That mark is no longer in the shed.');
  }
  if ((await store.hGet(keys.shedRejected(week), input.stencilId)) !== undefined) {
    return fail('That mark has been taken down.');
  }
  if (input.stencilId === stencilIdFor(week, input.player.userId)) {
    return fail('Leave your shells on someone else\u2019s mark.');
  }
  const givenKey = keys.shedShelled(week, input.player.userId);
  const given = await store.hGetAll(givenKey);
  if (given[input.stencilId] === '1') {
    return fail('You already left a shell there.');
  }
  if (Object.keys(given).length >= SHED_SHELLS_PER_WEEK) {
    return fail('Your shed shells are all given for this week.');
  }
  const wrote = await store.hSetNX(givenKey, input.stencilId, '1');
  if (!wrote) {
    return fail('You already left a shell there.');
  }
  const shells = await store.zIncrBy(keys.shedShells(week), input.stencilId, 1);
  const shellsLeft = Math.max(
    0,
    SHED_SHELLS_PER_WEEK - Object.keys(given).length - 1
  );
  return { type: 'shell', status: 'ok', stampId: input.stencilId, shells, shellsLeft };
}

export async function reviewShedStencil(
  store: TideStore,
  input: {
    today: string;
    stencilId: string;
    action: 'reject' | 'restore';
    isModerator: boolean;
  }
): Promise<ReviewShedResponse> {
  if (!input.isModerator) {
    return {
      type: 'shed-review',
      status: 'error',
      message: 'Only moderators can review the shed.',
    };
  }
  const week = weekMonday(input.today);
  const raw = await store.hGet(keys.shedStencils(week), input.stencilId);
  if (!raw) {
    return {
      type: 'shed-review',
      status: 'error',
      message: 'That mark is no longer in the shed.',
    };
  }
  if (input.action === 'reject') {
    await store.hSet(
      keys.shedRejected(week),
      input.stencilId,
      'Taken down by a moderator.'
    );
  } else {
    await store.hDel(keys.shedRejected(week), input.stencilId);
  }
  return {
    type: 'shed-review',
    status: 'ok',
    stencilId: input.stencilId,
    action: input.action,
  };
}

/**
 * The week's top not-rejected mark, frozen the first time a weekend puzzle
 * asks for it. Later shells cannot change that week's community tide.
 */
export async function featuredShedStencil(
  store: TideStore,
  date: string
): Promise<StoredShedStencil | undefined> {
  const week = weekMonday(date);
  const existing =
    (await store.get(keys.shedFeatured(week))) ??
    (await store.hGet(keys.shedByUser(week), FEATURED_FIELD));
  if (existing) {
    return readApproved(store, week, existing);
  }
  const top = await pickTopStencil(store, week);
  if (!top) {
    return undefined;
  }
  const claimed = await store.hSetNX(keys.shedByUser(week), FEATURED_FIELD, top.id);
  if (!claimed) {
    const id = await store.hGet(keys.shedByUser(week), FEATURED_FIELD);
    return id ? readApproved(store, week, id) : undefined;
  }
  await store.set(keys.shedFeatured(week), top.id);
  return top;
}

async function pickTopStencil(
  store: TideStore,
  week: string
): Promise<StoredShedStencil | undefined> {
  const rejected = await store.hGetAll(keys.shedRejected(week));
  const shelled = await store.zTop(keys.shedShells(week), 40);
  const queued = await store.zTop(keys.shedQueue(week), 80);
  const submittedAt = new Map(queued.map((row) => [row.member, row.score]));
  const ranked: { id: string; shells: number; at: number }[] = [];
  const seen = new Set<string>();
  for (const row of shelled) {
    if (rejected[row.member]) continue;
    seen.add(row.member);
    ranked.push({
      id: row.member,
      shells: row.score,
      at: submittedAt.get(row.member) ?? 0,
    });
  }
  for (const row of queued) {
    if (rejected[row.member] || seen.has(row.member)) continue;
    ranked.push({ id: row.member, shells: 0, at: row.score });
  }
  ranked.sort((a, b) => b.shells - a.shells || a.at - b.at);
  for (const row of ranked) {
    const stored = await readApproved(store, week, row.id);
    if (stored) {
      return stored;
    }
  }
  return undefined;
}

async function readApproved(
  store: TideStore,
  week: string,
  id: string
): Promise<StoredShedStencil | undefined> {
  if ((await store.hGet(keys.shedRejected(week), id)) !== undefined) {
    return undefined;
  }
  const raw = await store.hGet(keys.shedStencils(week), id);
  if (!raw) {
    return undefined;
  }
  return JSON.parse(raw) as StoredShedStencil;
}

/**
 * Build Saturday's community tide or Sunday's spring tide from the week's
 * featured mark. Returns undefined when the shed is empty or the mark cannot
 * be certified on today's beach (the caller falls back to the generator).
 */
export async function communityPuzzleFor(
  store: TideStore,
  date: string,
  heritage: { x: number; y: number } | undefined
): Promise<{ puzzle: Puzzle; special: TideSpecial } | undefined> {
  const weekday = weekdayName(date);
  if (weekday !== 'saturday' && weekday !== 'sunday') {
    return undefined;
  }
  const featured = await featuredShedStencil(store, date);
  if (!featured) {
    return undefined;
  }
  const puzzle = buildCommunityPuzzle(date, featured, heritage);
  if (!puzzle) {
    return undefined;
  }
  const special: TideSpecial =
    weekday === 'sunday'
      ? { kind: 'spring', label: 'Spring tide', author: featured.username }
      : { kind: 'community', label: 'Community tide', author: featured.username };
  return { puzzle, special };
}

export function buildCommunityPuzzle(
  date: string,
  stored: StoredShedStencil,
  heritage: { x: number; y: number } | undefined
): Puzzle | undefined {
  const difficulty = difficultyForDate(date);
  const placed = placeShapeOnBoard(
    stored.shape,
    stored.width,
    stored.height,
    difficulty.width,
    difficulty.height
  );
  if (!placed) {
    return undefined;
  }
  const tryBuild = (rocks: Point[] | undefined): Puzzle | undefined => {
    const validated = validateUgc({
      width: difficulty.width,
      height: difficulty.height,
      shape: placed,
      ...(rocks && rocks.length > 0 ? { rocks } : {}),
    });
    if (!validated.ok) {
      return undefined;
    }
    return {
      date,
      weekday: difficulty.name,
      weekdayIndex: weekdayIndex(date),
      beach: validated.beach,
      stencil: validated.stencil,
      par: validated.par,
      budget: validated.par + difficulty.slack,
      solution: validated.solution,
    };
  };

  const heritagePoint =
    heritage &&
    heritage.x >= 0 &&
    heritage.y >= 0 &&
    heritage.x < difficulty.width &&
    heritage.y < difficulty.height - 1
      ? { x: heritage.x, y: heritage.y }
      : undefined;
  const onMark =
    heritagePoint !== undefined &&
    placed.some((p) => p.x === heritagePoint.x && p.y === heritagePoint.y);
  if (heritagePoint && !onMark) {
    const withRock = tryBuild([heritagePoint]);
    if (withRock) {
      return withRock;
    }
  }
  return tryBuild(undefined);
}

export function springSpecial(): TideSpecial {
  return { kind: 'spring', label: 'Spring tide' };
}

export function dailyPostTitle(date: string, special: TideSpecial | undefined): string {
  const when = prettyShortDate(date);
  if (special?.kind === 'community') {
    return `Tidemark \u00b7 ${when} \u00b7 the community tide is in`;
  }
  if (special?.kind === 'spring') {
    return `Tidemark \u00b7 ${when} \u00b7 spring tide is in`;
  }
  return `Tidemark \u00b7 ${when} \u00b7 today\u2019s tide is in`;
}

function prettyShortDate(date: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  }).format(new Date(`${date}T00:00:00Z`));
}

function toPublicStencil(
  stored: StoredShedStencil,
  extra: {
    shells: number;
    mine: boolean;
    shelledByMe: boolean;
    featured: boolean;
    rejected?: boolean;
  }
): ShedStencil {
  const stencil: ShedStencil = {
    id: stored.id,
    username: stored.username,
    width: stored.width,
    height: stored.height,
    shape: stored.shape.map((p) => ({ x: p.x, y: p.y })),
    par: stored.par,
    shells: extra.shells,
    mine: extra.mine,
    shelledByMe: extra.shelledByMe,
    featured: extra.featured,
  };
  if (extra.rejected) {
    stencil.rejected = true;
  }
  return stencil;
}

export function shedMarkAsStencil(mark: Pick<ShedStencil, 'width' | 'height' | 'shape'>) {
  return stencilFromPoints(mark.shape, mark.width, mark.height);
}
