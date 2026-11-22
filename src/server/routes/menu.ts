import { Hono } from 'hono';
import type { UiResponse } from '@devvit/web/shared';
import { context } from '@devvit/web/server';
import { ensureDailyPost } from '../core/post';

export const menu = new Hono();

menu.post('/post-create', async (c) => {
  try {
    const { postId, created } = await ensureDailyPost();
    return c.json<UiResponse>(
      {
        showToast: created ? "Today's Tidemark is up." : "Today's Tidemark was already up.",
        navigateTo: `https://www.reddit.com/r/${context.subredditName}/comments/${postId}`,
      },
      200
    );
  } catch (error) {
    console.error(`Error creating Tidemark post: ${error}`);
    return c.json<UiResponse>({ showToast: "Could not post today's Tidemark." }, 400);
  }
});
