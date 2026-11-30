import { reddit } from '@devvit/web/server';
import { utcToday } from '../../shared/engine';
import { ensureDailyPostFor } from '../../shared/service';
import { redisStore } from './redisStore';

/**
 * Posts the tide for a date once. Returns the existing post id when that
 * day's tide is already up, so the scheduler, install trigger, and menu
 * can all call this safely.
 */
export const ensureDailyPost = async (
  date: string = utcToday()
): Promise<{ postId: string; created: boolean }> =>
  ensureDailyPostFor(
    redisStore,
    async ({ title, textFallback, date: postDate }) => {
      const post = await reddit.submitCustomPost({
        title,
        postData: { date: postDate },
        textFallback: { text: textFallback },
      });
      return { id: post.id };
    },
    date
  );
