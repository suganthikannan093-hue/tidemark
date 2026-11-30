import { puzzleSummary } from '../engine';
import { keys } from './keys';
import { dailyPostTitle } from './shed';
import type { TideStore } from './store';
import { addUtcDays, dailyPuzzle, utcDatesInclusive } from './tide';

const POST_LOCK_MS = 180_000;

export type PublishDailyPost = (input: {
  date: string;
  title: string;
  textFallback: string;
}) => Promise<{ id: string }>;

/**
 * Posts the tide for a date once. A short lock on `tide:post-locks` stops
 * the scheduler, the install trigger, and the moderator menu from submitting
 * two custom posts when they overlap. Stale locks older than three minutes
 * can be taken over so a crashed attempt does not block the day forever.
 */
export async function ensureDailyPostFor(
  store: TideStore,
  publish: PublishDailyPost,
  date: string,
  now: number = Date.now()
): Promise<{ postId: string; created: boolean }> {
  const existing = await store.get(keys.post(date));
  if (existing) {
    return { postId: existing, created: false };
  }

  const locked = await acquirePostLock(store, date, now);
  if (!locked) {
    for (let attempt = 0; attempt < 8; attempt += 1) {
      const again = await store.get(keys.post(date));
      if (again) {
        return { postId: again, created: false };
      }
      await new Promise((resolve) => setTimeout(resolve, 25));
    }
    throw new Error("Today's Tidemark is already being posted.");
  }

  try {
    const { puzzle, special } = await dailyPuzzle(store, date);
    const post = await publish({
      date,
      title: dailyPostTitle(date, special),
      textFallback: `${puzzleSummary(puzzle)}\n\nOpen the post to dig channels, raise dunes, and call the tide.`,
    });
    await store.set(keys.post(date), post.id);
    await store.set(keys.postDate(post.id), date);
    return { postId: post.id, created: true };
  } catch (error) {
    await store.hDel(keys.postLocks(), date);
    throw error;
  }
}

async function acquirePostLock(
  store: TideStore,
  date: string,
  now: number
): Promise<boolean> {
  if (await store.hSetNX(keys.postLocks(), date, String(now))) {
    return true;
  }
  const raw = await store.hGet(keys.postLocks(), date);
  const lockedAt = parseInt(raw ?? '', 10);
  if (Number.isFinite(lockedAt) && now - lockedAt < POST_LOCK_MS) {
    return false;
  }
  await store.hDel(keys.postLocks(), date);
  return store.hSetNX(keys.postLocks(), date, String(now));
}

/** How far back a catch-up sweep looks for an existing post to start from. */
export const DAILY_POST_LOOKBACK_DAYS = 21;

export type CatchUpDailyPost = {
  date: string;
  postId?: string;
  created: boolean;
  error?: string;
};

/**
 * Fills any missing daily posts from the earliest post in the lookback
 * window through `today`. If the installation has no posts yet, only
 * today is created — we do not invent a fortnight of pre-install tides.
 * Each date is still first-writer-wins via ensureDailyPostFor.
 */
export async function catchUpDailyPostsFor(
  store: TideStore,
  publish: PublishDailyPost,
  today: string,
  now: number = Date.now(),
  lookbackDays: number = DAILY_POST_LOOKBACK_DAYS
): Promise<CatchUpDailyPost[]> {
  const floor = addUtcDays(today, -lookbackDays);
  let earliest: string | undefined;
  for (const date of utcDatesInclusive(floor, today)) {
    if (await store.get(keys.post(date))) {
      if (!earliest || date < earliest) {
        earliest = date;
      }
    }
  }
  const start = earliest ?? today;
  const results: CatchUpDailyPost[] = [];
  for (const date of utcDatesInclusive(start, today)) {
    try {
      const res = await ensureDailyPostFor(store, publish, date, now);
      results.push({ date, postId: res.postId, created: res.created });
    } catch (error) {
      results.push({
        date,
        created: false,
        error: error instanceof Error ? error.message : 'Failed to post this tide.',
      });
    }
  }
  return results;
}

/** Remember that a moderator asked to land in the Stencil Shed review. */
export async function requestShedReview(
  store: TideStore,
  userId: string
): Promise<void> {
  if (!userId) return;
  await store.hSet(keys.openSheets(), userId, 'shed');
}

/** Consume a one-shot Stencil Shed review request for this user. */
export async function takeShedReviewRequest(
  store: TideStore,
  userId: string
): Promise<boolean> {
  if (!userId) return false;
  const value = await store.hGet(keys.openSheets(), userId);
  if (value !== 'shed') {
    return false;
  }
  await store.hDel(keys.openSheets(), userId);
  return true;
}
