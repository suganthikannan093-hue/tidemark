import { Hono } from 'hono';
import { context, reddit, redis } from '@devvit/web/server';
import type {
  CoastlineResponse,
  CommitRequest,
  CommitResponse,
  ErrorResponse,
  InitResponse,
  OfficialResult,
  ShareCommentRequest,
  ShareCommentResponse,
} from '../../shared/api';
import {
  applyMoves,
  formatResultCard,
  generatePuzzle,
  tideMatches,
  utcToday,
} from '../../shared/engine';
import { redisKeys } from '../core/keys';

export const api = new Hono();

api.get('/init', async (c) => {
  const { postId, userId } = context;
  if (!postId) {
    return c.json<ErrorResponse>(
      { status: 'error', message: 'postId is required but missing from context' },
      400
    );
  }

  const date = c.req.query('date') ?? utcToday();
  const puzzle = generatePuzzle(date);
  const username = (await reddit.getCurrentUsername()) ?? 'anonymous';

  let alreadyCommitted = false;
  let official: OfficialResult | undefined;
  let streak = 0;

  if (userId) {
    const raw = await redis.get(redisKeys.commit(date, userId));
    if (raw) {
      alreadyCommitted = true;
      official = JSON.parse(raw) as OfficialResult;
    }
    const streakRaw = await redis.get(redisKeys.streak(userId));
    if (streakRaw) {
      streak = parseInt(streakRaw, 10) || 0;
    }
  }

  const body: InitResponse = {
    type: 'init',
    postId,
    username,
    date,
    puzzle,
    alreadyCommitted,
    streak,
  };
  if (official) {
    body.official = official;
  }
  return c.json<InitResponse>(body);
});

api.post('/commit', async (c) => {
  const { postId, userId } = context;
  if (!postId || !userId) {
    return c.json<CommitResponse>(
      { type: 'commit', status: 'rejected', message: 'Sign in to commit today\'s tide.' },
      400
    );
  }

  const body = await c.req.json<CommitRequest>();
  const date = body.date ?? utcToday();
  if (date !== utcToday()) {
    return c.json<CommitResponse>(
      { type: 'commit', status: 'rejected', message: 'You can only commit today\'s official tide.' },
      400
    );
  }

  const existing = await redis.get(redisKeys.commit(date, userId));
  if (existing) {
    const result = JSON.parse(existing) as OfficialResult;
    const puzzle = generatePuzzle(date);
    const card = formatResultCard({
      date,
      moves: result.moves,
      par: result.par,
      budget: puzzle.budget,
      matched: true,
      stencil: puzzle.stencil,
    });
    return c.json<CommitResponse>({
      type: 'commit',
      status: 'already',
      result,
      card: card.text,
    });
  }

  const puzzle = generatePuzzle(date);
  if (!Array.isArray(body.moves) || body.moves.length > puzzle.budget) {
    return c.json<CommitResponse>(
      { type: 'commit', status: 'rejected', message: 'That shovel count is over the day\'s budget.' },
      400
    );
  }

  const solved = applyMoves(puzzle.beach, body.moves);
  if (!tideMatches(solved, puzzle.stencil)) {
    return c.json<CommitResponse>(
      {
        type: 'commit',
        status: 'rejected',
        message: 'The tide does not match today\'s mark. Practice, then commit a matching tide.',
      },
      400
    );
  }

  const card = formatResultCard({
    date,
    moves: body.moves.length,
    par: puzzle.par,
    budget: puzzle.budget,
    matched: true,
    stencil: puzzle.stencil,
  });
  const result: OfficialResult = {
    date,
    moves: body.moves.length,
    par: puzzle.par,
    stars: card.stars,
    matched: true,
  };
  await redis.set(redisKeys.commit(date, userId), JSON.stringify(result));
  await bumpStreak(userId, date);

  return c.json<CommitResponse>({
    type: 'commit',
    status: 'accepted',
    result,
    card: card.text,
  });
});

api.post('/share-comment', async (c) => {
  const { postId } = context;
  if (!postId) {
    return c.json<ShareCommentResponse>(
      { type: 'share', status: 'error', message: 'No post to comment on.' },
      400
    );
  }
  const body = await c.req.json<ShareCommentRequest>();
  const text = typeof body.text === 'string' ? body.text.trim() : '';
  if (!text) {
    return c.json<ShareCommentResponse>(
      { type: 'share', status: 'error', message: 'Nothing to share.' },
      400
    );
  }
  try {
    await reddit.submitComment({
      id: postId,
      text,
      runAs: 'USER',
    });
    return c.json<ShareCommentResponse>({ type: 'share', status: 'ok' });
  } catch (error) {
    console.error('share-comment failed', error);
    return c.json<ShareCommentResponse>(
      {
        type: 'share',
        status: 'error',
        message: 'Could not post the comment. Try again after the app is approved for user actions.',
      },
      400
    );
  }
});

api.get('/coastline', async (c) => {
  const date = c.req.query('date') ?? utcToday();
  const raw = await redis.get(redisKeys.coastline(date));
  const stamps = raw ? (JSON.parse(raw) as CoastlineResponse['stamps']) : [];
  return c.json<CoastlineResponse>({
    type: 'coastline',
    date,
    stamps,
    heritageRocks: [],
  });
});

async function bumpStreak(userId: string, date: string): Promise<void> {
  const last = await redis.get(redisKeys.lastOfficial(userId));
  const yesterday = previousUtcDate(date);
  let streak = 1;
  if (last === yesterday) {
    const raw = await redis.get(redisKeys.streak(userId));
    streak = (raw ? parseInt(raw, 10) : 0) + 1;
  } else if (last === date) {
    const raw = await redis.get(redisKeys.streak(userId));
    streak = raw ? parseInt(raw, 10) : 1;
  }
  await redis.set(redisKeys.streak(userId), String(streak));
  await redis.set(redisKeys.lastOfficial(userId), date);
}

function previousUtcDate(date: string): string {
  const year = Number(date.slice(0, 4));
  const month = Number(date.slice(5, 7));
  const day = Number(date.slice(8, 10));
  const utc = new Date(Date.UTC(year, month - 1, day));
  utc.setUTCDate(utc.getUTCDate() - 1);
  return utc.toISOString().slice(0, 10);
}
