import { Hono } from 'hono';
import type { UiResponse } from '@devvit/web/shared';
import { context, redis } from '@devvit/web/server';
import { createDailyPost } from '../core/post';
import { redisKeys } from '../core/keys';
import { utcToday } from '../../shared/engine';

export const menu = new Hono();

menu.post('/post-create', async (c) => {
  try {
    const date = utcToday();
    const { post } = await createDailyPost(date);
    await redis.set(redisKeys.post(date), post.id);
    return c.json<UiResponse>(
      {
        navigateTo: `https://www.reddit.com/r/${context.subredditName}/comments/${post.id}`,
      },
      200
    );
  } catch (error) {
    console.error(`Error creating Tidemark post: ${error}`);
    return c.json<UiResponse>({ showToast: 'Could not post today\'s Tidemark.' }, 400);
  }
});
