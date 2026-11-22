import { Hono } from 'hono';
import type { OnAppInstallRequest, TriggerResponse } from '@devvit/web/shared';
import { context } from '@devvit/web/server';
import { ensureDailyPost } from '../core/post';

export const triggers = new Hono();

async function postTodaysTide(label: string): Promise<TriggerResponse> {
  const { postId, created } = await ensureDailyPost();
  const message = created
    ? `Tidemark posted in r/${context.subredditName} as ${postId} (${label}).`
    : `Today's Tidemark already exists (${postId}).`;
  console.log(message);
  return { status: 'success', message };
}

triggers.post('/on-app-install', async (c) => {
  try {
    const input = await c.req.json<OnAppInstallRequest>();
    return c.json<TriggerResponse>(await postTodaysTide(input.type), 200);
  } catch (error) {
    console.error(`Error on app install: ${error}`);
    return c.json<TriggerResponse>(
      { status: 'error', message: 'Failed to post the first Tidemark.' },
      400
    );
  }
});

triggers.post('/on-app-upgrade', async (c) => {
  try {
    const input = await c.req.json<OnAppInstallRequest>();
    return c.json<TriggerResponse>(await postTodaysTide(input.type), 200);
  } catch (error) {
    console.error(`Error on app upgrade: ${error}`);
    return c.json<TriggerResponse>(
      {
        status: 'error',
        message: "Upgrade ran, but posting today's tide failed.",
      },
      400
    );
  }
});
