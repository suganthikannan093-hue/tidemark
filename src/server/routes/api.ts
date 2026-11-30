import { Hono } from 'hono';
import { context, reddit } from '@devvit/web/server';
import type {
  CoastlineResponse,
  CommitResponse,
  ErrorResponse,
  InitResponse,
  ReviewShedResponse,
  ShedResponse,
  ShareCommentResponse,
  ShellResponse,
  SubmitShedResponse,
} from '../../shared/api';
import { isDateString, utcToday } from '../../shared/engine';
import {
  coastline,
  commitTide,
  initView,
  keys,
  leaveShedShell,
  leaveShell,
  listShed,
  prepareShare,
  reviewShedStencil,
  streakFlairText,
  submitShedStencil,
  takeShedReviewRequest,
  undoShare,
  type Player,
} from '../../shared/service';
import { redisStore } from '../core/redisStore';

export const api = new Hono();

async function applyStreakFlair(
  username: string,
  streak: number
): Promise<void> {
  const subredditName = context.subredditName;
  if (!subredditName || !username || username === 'a beachcomber') return;
  try {
    await reddit.setUserFlair({
      subredditName,
      username,
      text: streakFlairText(streak),
      backgroundColor: '#156275',
      textColor: 'light',
    });
  } catch (error) {
    console.error('setUserFlair failed', error);
  }
}

/** The tide date a post plays: its post data, then Redis, then today. */
async function postDate(postId: string | undefined): Promise<string> {
  const fromData = context.postData?.date;
  if (typeof fromData === 'string' && isDateString(fromData)) {
    return fromData;
  }
  if (postId) {
    const stored = await redisStore.get(keys.postDate(postId));
    if (stored && isDateString(stored)) {
      return stored;
    }
  }
  return utcToday();
}

async function currentPlayer(): Promise<Player | undefined> {
  const { userId } = context;
  if (!userId) {
    return undefined;
  }
  const username =
    context.username ?? (await reddit.getCurrentUsername()) ?? 'a beachcomber';
  return { userId, username };
}

async function isCurrentModerator(username: string | undefined): Promise<boolean> {
  const subredditName = context.subredditName;
  if (!subredditName || !username || username === 'a beachcomber') {
    return false;
  }
  try {
    const mods = await reddit.getModerators({ subredditName, username }).all();
    return mods.length > 0;
  } catch (error) {
    console.error('getModerators failed', error);
    return false;
  }
}

async function readJson(c: {
  req: { json: () => Promise<unknown> };
}): Promise<Record<string, unknown>> {
  try {
    const body = await c.req.json();
    return typeof body === 'object' && body !== null
      ? (body as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
}

api.get('/init', async (c) => {
  const { postId } = context;
  if (!postId) {
    return c.json<ErrorResponse>(
      { status: 'error', message: 'Open Tidemark from its post.' },
      400
    );
  }
  const today = utcToday();
  const date = await postDate(postId);
  if (date > today) {
    return c.json<ErrorResponse>(
      { status: 'error', message: 'This tide has not come in yet.' },
      400
    );
  }
  const player = await currentPlayer();
  const view = await initView(redisStore, { date, today, player });
  const isModerator = await isCurrentModerator(player?.username);
  const body: InitResponse = {
    type: 'init',
    postId,
    username: player?.username ?? '',
    date,
    today,
    isToday: view.isToday,
    puzzle: view.puzzle,
    streak: view.streak,
    bestStreak: view.bestStreak,
    shared: view.shared,
    stats: view.stats,
    isModerator,
  };
  if (view.heritage) body.heritage = view.heritage;
  if (view.official) body.official = view.official;
  if (view.special) body.special = view.special;
  if (isModerator && player && (await takeShedReviewRequest(redisStore, player.userId))) {
    body.openSheet = 'shed';
  }
  return c.json<InitResponse>(body);
});

api.post('/commit', async (c) => {
  const player = await currentPlayer();
  if (!player) {
    return c.json<CommitResponse>(
      {
        type: 'commit',
        status: 'rejected',
        message: 'Log in to Reddit to record today\u2019s tide.',
      },
      401
    );
  }
  const body = await readJson(c);
  const date = await postDate(context.postId);
  const res = await commitTide(redisStore, {
    date,
    today: utcToday(),
    player,
    moves: body.moves,
    tides: body.tides,
    now: Date.now(),
  });
  if (res.status === 'accepted') {
    await applyStreakFlair(player.username, res.streak);
  }
  return c.json<CommitResponse>(res, res.status === 'rejected' ? 400 : 200);
});

api.post('/share-comment', async (c) => {
  const { postId } = context;
  const player = await currentPlayer();
  if (!postId || !player) {
    return c.json<ShareCommentResponse>(
      {
        type: 'share',
        status: 'error',
        message: 'Log in to Reddit to share your tide.',
      },
      401
    );
  }
  const date = await postDate(postId);
  const prepared = await prepareShare(redisStore, {
    date,
    today: utcToday(),
    player,
  });
  if (!prepared.ok) {
    return c.json<ShareCommentResponse>(
      { type: 'share', status: 'error', message: prepared.message },
      400
    );
  }
  try {
    await reddit.submitComment({
      id: postId,
      text: prepared.text,
      runAs: 'USER',
    });
    return c.json<ShareCommentResponse>({
      type: 'share',
      status: 'ok',
      text: prepared.text,
    });
  } catch (error) {
    console.error('share-comment failed', error);
    await undoShare(redisStore, date, player.userId);
    return c.json<ShareCommentResponse>(
      {
        type: 'share',
        status: 'error',
        message: 'Reddit did not take the comment. Try again in a moment.',
      },
      502
    );
  }
});

api.get('/coastline', async (c) => {
  const date = await postDate(context.postId);
  const player = await currentPlayer();
  return c.json<CoastlineResponse>(await coastline(redisStore, date, player));
});

api.post('/shell', async (c) => {
  const player = await currentPlayer();
  if (!player) {
    return c.json<ShellResponse>(
      {
        type: 'shell',
        status: 'error',
        message: 'Log in to Reddit to leave a shell.',
      },
      401
    );
  }
  const body = await readJson(c);
  const stampId = typeof body.stampId === 'string' ? body.stampId : '';
  const date = await postDate(context.postId);
  const res = await leaveShell(redisStore, {
    date,
    today: utcToday(),
    stampId,
    player,
  });
  return c.json<ShellResponse>(res, res.status === 'ok' ? 200 : 400);
});

api.get('/shed', async (c) => {
  const player = await currentPlayer();
  const isModerator = await isCurrentModerator(player?.username);
  return c.json<ShedResponse>(
    await listShed(redisStore, { today: utcToday(), player, isModerator })
  );
});

api.post('/shed/submit', async (c) => {
  const player = await currentPlayer();
  if (!player) {
    return c.json<SubmitShedResponse>(
      {
        type: 'shed-submit',
        status: 'error',
        message: 'Log in to Reddit to hang a mark in the shed.',
      },
      401
    );
  }
  const body = await readJson(c);
  const res = await submitShedStencil(redisStore, {
    today: utcToday(),
    player,
    width: body.width,
    height: body.height,
    shape: body.shape,
    now: Date.now(),
  });
  return c.json<SubmitShedResponse>(res, res.status === 'ok' ? 200 : 400);
});

api.post('/shed/shell', async (c) => {
  const player = await currentPlayer();
  if (!player) {
    return c.json<ShellResponse>(
      {
        type: 'shell',
        status: 'error',
        message: 'Log in to Reddit to leave a shell.',
      },
      401
    );
  }
  const body = await readJson(c);
  const stencilId = typeof body.stencilId === 'string' ? body.stencilId : '';
  const res = await leaveShedShell(redisStore, {
    today: utcToday(),
    stencilId,
    player,
  });
  return c.json<ShellResponse>(res, res.status === 'ok' ? 200 : 400);
});

api.post('/shed/review', async (c) => {
  const player = await currentPlayer();
  const isModerator = await isCurrentModerator(player?.username);
  const body = await readJson(c);
  const stencilId = typeof body.stencilId === 'string' ? body.stencilId : '';
  const action = body.action === 'restore' ? 'restore' : 'reject';
  const res = await reviewShedStencil(redisStore, {
    today: utcToday(),
    stencilId,
    action,
    isModerator,
  });
  return c.json<ReviewShedResponse>(res, res.status === 'ok' ? 200 : 400);
});
