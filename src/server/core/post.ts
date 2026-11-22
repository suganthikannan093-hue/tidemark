import { reddit } from '@devvit/web/server';
import { puzzleSummary, utcToday } from '../../shared/engine';
import { dailyPuzzle, keys, prettyDate } from '../../shared/service';
import { redisStore } from './redisStore';

/**
 * Posts the tide for a date once. Returns the existing post id when that
 * day's tide is already up, so the scheduler, install trigger, and menu
 * can all call this safely.
 */
export const ensureDailyPost = async (
  date: string = utcToday()
): Promise<{ postId: string; created: boolean }> => {
  const existing = await redisStore.get(keys.post(date));
  if (existing) {
    return { postId: existing, created: false };
  }
  const { puzzle } = await dailyPuzzle(redisStore, date);
  const post = await reddit.submitCustomPost({
    title: `Tidemark \u00b7 ${prettyDate(date)} \u00b7 today\u2019s tide is in`,
    postData: { date },
    textFallback: {
      text: `${puzzleSummary(puzzle)}\n\nOpen the post to dig channels, raise dunes, and call the tide.`,
    },
  });
  await redisStore.set(keys.post(date), post.id);
  await redisStore.set(keys.postDate(post.id), date);
  return { postId: post.id, created: true };
};

