import { Hono } from 'hono';
import type { UiResponse } from '@devvit/web/shared';
import { context } from '@devvit/web/server';
import { ensureRecentDailyPosts } from '../core/post';
import { requestShedReview } from '../../shared/service';
import { redisStore } from '../core/redisStore';
import { utcToday } from '../../shared/engine';

export const menu = new Hono();

function todaysPostId(
  results: Awaited<ReturnType<typeof ensureRecentDailyPosts>>,
  today: string
): string | undefined {
  return results.find((row) => row.date === today && row.postId)?.postId;
}

menu.post('/post-create', async (c) => {
  try {
    const today = utcToday();
    const results = await ensureRecentDailyPosts(today);
    const postId = todaysPostId(results, today);
    if (!postId) {
      return c.json<UiResponse>({ showToast: "Could not post today's Tidemark." }, 400);
    }
    const createdToday = results.some((row) => row.date === today && row.created);
    const filled = results.filter((row) => row.created && row.date !== today).length;
    const toast = createdToday
      ? "Today's Tidemark is up."
      : filled
        ? "Today's Tidemark was already up. Missing days were posted."
        : "Today's Tidemark was already up.";
    return c.json<UiResponse>(
      {
        showToast: toast,
        navigateTo: `https://www.reddit.com/r/${context.subredditName}/comments/${postId}`,
      },
      200
    );
  } catch (error) {
    console.error(`Error creating Tidemark post: ${error}`);
    return c.json<UiResponse>({ showToast: "Could not post today's Tidemark." }, 400);
  }
});

menu.post('/review-shed', async (c) => {
  try {
    const today = utcToday();
    const results = await ensureRecentDailyPosts(today);
    const postId = todaysPostId(results, today);
    if (!postId) {
      return c.json<UiResponse>(
        { showToast: 'Could not open today’s Tidemark.' },
        400
      );
    }
    if (context.userId) {
      await requestShedReview(redisStore, context.userId);
    }
    return c.json<UiResponse>(
      {
        showToast: 'Opening the Stencil Shed to review marks.',
        navigateTo: `https://www.reddit.com/r/${context.subredditName}/comments/${postId}`,
      },
      200
    );
  } catch (error) {
    console.error(`Error opening the Stencil Shed: ${error}`);
    return c.json<UiResponse>(
      { showToast: 'Could not open today’s Tidemark.' },
      400
    );
  }
});
