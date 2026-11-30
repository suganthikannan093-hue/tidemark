import { reddit } from '@devvit/web/server';
import { utcToday } from '../../shared/engine';
import {
  catchUpDailyPostsFor,
  ensureDailyPostFor,
  type CatchUpDailyPost,
} from '../../shared/service';
import { redisStore } from './redisStore';

const publish = async ({
  title,
  textFallback,
  date: postDate,
}: {
  title: string;
  textFallback: string;
  date: string;
}) => {
  const post = await reddit.submitCustomPost({
    title,
    postData: { date: postDate },
    textFallback: { text: textFallback },
  });
  return { id: post.id };
};

/**
 * Posts the tide for a date once. Returns the existing post id when that
 * day's tide is already up, so the scheduler, install trigger, and menu
 * can all call this safely.
 */
export const ensureDailyPost = async (
  date: string = utcToday()
): Promise<{ postId: string; created: boolean }> =>
  ensureDailyPostFor(redisStore, publish, date);

/**
 * Posts today and fills any missing days back to the earliest known post
 * in the lookback window. Used by the scheduler, install/upgrade, and menus
 * so a missed midnight run is repaired the next time anything posts.
 */
export const ensureRecentDailyPosts = async (
  today: string = utcToday(),
  now: number = Date.now()
): Promise<CatchUpDailyPost[]> =>
  catchUpDailyPostsFor(redisStore, publish, today, now);
