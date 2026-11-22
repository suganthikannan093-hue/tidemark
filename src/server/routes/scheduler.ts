import { Hono } from 'hono';
import type { TaskRequest, TaskResponse } from '@devvit/web/server';
import { ensureDailyPost } from '../core/post';
import { utcToday } from '../../shared/engine';

export const schedulerRoutes = new Hono();

/**
 * Runs at 00:00 UTC. Freezes the day's puzzle (with yesterday's heritage rock)
 * and posts it once.
 */
schedulerRoutes.post('/daily-tide', async (c) => {
  await c.req.json<TaskRequest>();
  const date = utcToday();
  try {
    const { postId, created } = await ensureDailyPost(date);
    console.log(`Tidemark ${date}: ${created ? 'posted' : 'already up'} as ${postId}`);
    return c.json<TaskResponse>({ status: 'ok' }, 200);
  } catch (error) {
    console.error(`daily-tide failed for ${date}:`, error);
    return c.json<TaskResponse>({ status: 'error' }, 500);
  }
});
