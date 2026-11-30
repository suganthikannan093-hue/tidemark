import type {
  CoastlineResponse,
  CommitResponse,
  InitResponse,
  ReviewShedResponse,
  ShedResponse,
  ShareCommentResponse,
  ShellResponse,
  SubmitShedResponse,
} from '../../shared/api';
import type { Move, Point } from '../../shared/engine';

/** Everything the game asks of its server. Reddit and local play share this shape. */
export type TideClient = {
  mode: 'reddit' | 'local';
  init(): Promise<InitResponse>;
  commit(date: string, moves: Move[], tides: number): Promise<CommitResponse>;
  share(date: string): Promise<ShareCommentResponse>;
  coastline(): Promise<CoastlineResponse>;
  shell(date: string, stampId: string): Promise<ShellResponse>;
  shed(): Promise<ShedResponse>;
  submitShed(width: number, height: number, shape: Point[]): Promise<SubmitShedResponse>;
  shedShell(stencilId: string): Promise<ShellResponse>;
  reviewShed(stencilId: string, action: 'reject' | 'restore'): Promise<ReviewShedResponse>;
};

/** No Tidemark server answered at all: the page is open outside Reddit. */
export class NoServerError extends Error {}

async function call<T>(path: string, body?: unknown): Promise<T> {
  const init: RequestInit =
    body === undefined
      ? { method: 'GET' }
      : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) };
  let res: Response;
  try {
    res = await fetch(path, init);
  } catch {
    throw new NoServerError('The harbour is out of reach. Check your connection.');
  }
  const text = await res.text();
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new NoServerError(`No Tidemark server here (${res.status}).`);
  }
  if (!res.ok && typeof parsed === 'object' && parsed !== null && 'type' in parsed) {
    // Typed refusals (rejected commit, used shell) are part of the game.
    return parsed as T;
  }
  if (!res.ok) {
    const message =
      typeof parsed === 'object' && parsed !== null && 'message' in parsed
        ? String((parsed as { message: unknown }).message)
        : `Tidemark server error (${res.status}).`;
    throw new Error(message);
  }
  return parsed as T;
}

export const redditClient: TideClient = {
  mode: 'reddit',
  init: () => call<InitResponse>('/api/init'),
  commit: (date, moves, tides) => call<CommitResponse>('/api/commit', { date, moves, tides }),
  share: (date) => call<ShareCommentResponse>('/api/share-comment', { date }),
  coastline: () => call<CoastlineResponse>('/api/coastline'),
  shell: (date, stampId) => call<ShellResponse>('/api/shell', { date, stampId }),
  shed: () => call<ShedResponse>('/api/shed'),
  submitShed: (width, height, shape) =>
    call<SubmitShedResponse>('/api/shed/submit', { width, height, shape }),
  shedShell: (stencilId) => call<ShellResponse>('/api/shed/shell', { stencilId }),
  reviewShed: (stencilId, action) =>
    call<ReviewShedResponse>('/api/shed/review', { stencilId, action }),
};
