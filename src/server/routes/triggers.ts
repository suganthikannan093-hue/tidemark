import { Hono } from 'hono';
import type { OnAppInstallRequest, TriggerResponse } from '@devvit/web/shared';
import { context, redis } from '@devvit/web/server';
import { createDailyPost } from '../core/post';
import { redisKeys } from '../core/keys';
import { utcToday } from '../../shared/engine';

export const triggers = new Hono();

async function postTodaysTide(label: string): Promise<TriggerResponse> {
  const date = utcToday();
  const existing = await redis.get(redisKeys.post(date));
  if (existing) {
    return {
      status: 'success',
      message: `Today's Tidemark already exists (${existing}).`,
    };
  }
  const { post } = await createDailyPost(date);
  await redis.set(redisKeys.post(date), post.id);
  return {
    status: 'success',
    message: `Tidemark posted in r/${context.subredditName} as ${post.id} (${label}).`,
  };
}

triggers.post('/on-app-install', async (c) => {
  try {
    const input = await c.req.json<OnAppInstallRequest>();
    const result = await postTodaysTide(input.type);
    return c.json<TriggerResponse>(result, 200);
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
    const result = await postTodaysTide(input.type);
    return c.json<TriggerResponse>(result, 200);
  } catch (error) {
    console.error(`Error on app upgrade: ${error}`);
    return c.json<TriggerResponse>(
      { status: 'error', message: 'Upgrade ran, but posting today\'s tide failed.' },
      400
    );
  }
});
