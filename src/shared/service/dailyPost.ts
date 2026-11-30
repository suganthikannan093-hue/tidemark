import { puzzleSummary } from '../engine';
import { keys } from './keys';
import { dailyPostTitle } from './shed';
import type { TideStore } from './store';
import { dailyPuzzle } from './tide';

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
