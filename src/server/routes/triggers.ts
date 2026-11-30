import { Hono } from 'hono';
import type { OnAppInstallRequest, TriggerResponse } from '@devvit/web/shared';
import { context, scheduler } from '@devvit/web/server';
import { ensureRecentDailyPosts } from '../core/post';
import { utcToday } from '../../shared/engine';

export const triggers = new Hono();

async function logSchedulerJobs(label: string): Promise<void> {
  try {
    const jobs = await scheduler.listJobs();
    const summary = jobs.map((job) => {
      const when = 'cron' in job && job.cron ? `cron:${job.cron}` : 'once';
      return `${job.name} (${when})`;
    });
    console.log(
      `scheduler jobs on ${label}: ${summary.length ? summary.join('; ') : 'none listed'}`
    );
  } catch (error) {
    console.error(`Could not list scheduler jobs on ${label}:`, error);
  }
}

function logCatchUp(label: string, results: Awaited<ReturnType<typeof ensureRecentDailyPosts>>): void {
  for (const row of results) {
    if (row.error) {
      console.error(`Tidemark ${row.date}: failed (${row.error})`);
    } else if (row.created) {
      console.log(
        `Tidemark posted in r/${context.subredditName} as ${row.postId} (${label}, ${row.date}).`
      );
    } else {
      console.log(`Tidemark ${row.date} already exists (${row.postId}).`);
    }
  }
}

async function postTodaysTide(label: string): Promise<TriggerResponse> {
  await logSchedulerJobs(label);
  const today = utcToday();
  const results = await ensureRecentDailyPosts(today);
  logCatchUp(label, results);
  const todays = results.find((row) => row.date === today);
  if (!todays || todays.error || !todays.postId) {
    const message = todays?.error ?? "Failed to post today's Tidemark.";
    return { status: 'error', message };
  }
  const created = results.some((row) => row.created);
  const message = todays.created
    ? `Tidemark posted in r/${context.subredditName} as ${todays.postId} (${label}).`
    : created
      ? `Today's Tidemark already exists (${todays.postId}); missing days were posted.`
      : `Today's Tidemark already exists (${todays.postId}).`;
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
