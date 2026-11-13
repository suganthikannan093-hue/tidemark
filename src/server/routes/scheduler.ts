import { Hono } from 'hono';
import type { TaskRequest, TaskResponse } from '@devvit/web/server';
import { redis } from '@devvit/web/server';
import { createDailyPost } from '../core/post';
import { redisKeys } from '../core/keys';
import { utcToday } from '../../shared/engine';

export const schedulerRoutes = new Hono();

/**
 * Runs at 00:00 UTC. Posts the day's tide using the date-seeded generator.
 * Yesterday's top coastline stamp becoming a rock is wired in a later
 * milestone (heritage rocks are already supported by the engine).
 */
schedulerRoutes.post('/daily-tide', async (c) => {
  await c.req.json<TaskRequest>();
  const date = utcToday();
  try {
    const existing = await redis.get(redisKeys.post(date));
    if (existing) {
      return c.json<TaskResponse>({ status: 'ok' }, 200);
    }
    const { post } = await createDailyPost(date);
    await redis.set(redisKeys.post(date), post.id);
    console.log(`Posted Tidemark ${date} as ${post.id}`);
    return c.json<TaskResponse>({ status: 'ok' }, 200);
  } catch (error) {
    console.error(`daily-tide failed for ${date}:`, error);
    return c.json<TaskResponse>({ status: 'error' }, 500);
  }
});
