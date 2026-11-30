import { Hono } from 'hono';
import type { TaskRequest, TaskResponse } from '@devvit/web/server';
import { ensureRecentDailyPosts } from '../core/post';
import { utcToday } from '../../shared/engine';
import type { CatchUpDailyPost } from '../../shared/service';

export const schedulerRoutes = new Hono();

function logCatchUp(label: string, today: string, results: CatchUpDailyPost[]): void {
  const created = results.filter((row) => row.created);
  const failed = results.filter((row) => row.error);
  const already = results.filter((row) => !row.created && !row.error);
  console.log(`daily-tide start ${today} (${label})`);
  for (const row of results) {
    if (row.error) {
      console.error(`Tidemark ${row.date}: failed (${row.error})`);
    } else {
      console.log(
        `Tidemark ${row.date}: ${row.created ? 'posted' : 'already up'} as ${row.postId}`
      );
    }
  }
  console.log(
    `daily-tide done ${today} (${label}): created ${created.length}, already ${already.length}, failed ${failed.length}`
  );
}

/**
 * Runs at 00:00 UTC, with later catch-up hours in case the midnight
 * delivery is dropped. Freezes each missing day's puzzle and posts it once.
 */
async function runDailyTide(label: string): Promise<boolean> {
  const date = utcToday();
  try {
    const results = await ensureRecentDailyPosts(date);
    logCatchUp(label, date, results);
    return !results.some((row) => row.error);
  } catch (error) {
    console.error(`daily-tide failed for ${date} (${label}):`, error);
    return false;
  }
}

schedulerRoutes.post('/daily-tide', async (c) => {
  await c.req.json<TaskRequest>().catch(() => undefined);
  const ok = await runDailyTide('midnight');
  return c.json<TaskResponse>({}, ok ? 200 : 500);
});

schedulerRoutes.post('/daily-tide-catchup', async (c) => {
  await c.req.json<TaskRequest>().catch(() => undefined);
  const ok = await runDailyTide('catch-up');
  return c.json<TaskResponse>({}, ok ? 200 : 500);
});
