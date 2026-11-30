import type { InitResponse } from '../../shared/api';
import { isDateString, utcToday } from '../../shared/engine';
import {
  coastline,
  commitTide,
  createMemoryStore,
  initView,
  leaveShedShell,
  leaveShell,
  listShed,
  prepareShare,
  reviewShedStencil,
  submitShedStencil,
  type MemorySnapshot,
  type MemoryStore,
  type Player,
} from '../../shared/service';
import type { TideClient } from './tideClient';

const STORAGE_KEY = 'tidemark:local-beach:v1';

function loadSnapshot(): MemorySnapshot | undefined {
  try {
    const raw = typeof localStorage === 'undefined' ? null : localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as MemorySnapshot) : undefined;
  } catch {
    return undefined;
  }
}

function saveSnapshot(snapshot: MemorySnapshot): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
  } catch {
    // Private mode or full storage: the beach still plays, it just forgets.
  }
}

export type LocalClientOptions = {
  /** Play a specific date as if it were today (preview and tests). */
  date?: string;
  username?: string;
  /** Keep progress in localStorage. Off for screenshots. */
  persist?: boolean;
  store?: MemoryStore;
};

/**
 * Runs the same game service in the browser. Used when Tidemark is opened
 * outside Reddit or the server cannot be reached, so the beach stays playable.
 */
export function createLocalClient(options: LocalClientOptions = {}): TideClient & { store: MemoryStore } {
  const date = options.date && isDateString(options.date) ? options.date : utcToday();
  const today = date;
  const player: Player = { userId: 't2_local_player', username: options.username ?? 'you' };
  const store =
    options.store ??
    (options.persist === false ? createMemoryStore() : createMemoryStore(loadSnapshot(), saveSnapshot));

  return {
    mode: 'local',
    store,
    async init() {
      const view = await initView(store, { date, today, player });
      const res: InitResponse = {
        type: 'init',
        postId: 'local',
        username: player.username,
        date,
        today,
        isToday: view.isToday,
        puzzle: view.puzzle,
        streak: view.streak,
        bestStreak: view.bestStreak,
        shared: view.shared,
        stats: view.stats,
      };
      if (view.heritage) res.heritage = view.heritage;
      if (view.official) res.official = view.official;
      if (view.special) res.special = view.special;
      res.isModerator = true;
      return res;
    },
    commit: (commitDate, moves, tides) =>
      commitTide(store, { date: commitDate, today, player, moves, tides, now: Date.now() }),
    async share(shareDate) {
      const prepared = await prepareShare(store, { date: shareDate, today, player });
      if (!prepared.ok) {
        return { type: 'share', status: 'error', message: prepared.message };
      }
      try {
        await navigator.clipboard.writeText(prepared.text);
      } catch {
        // Clipboard can be blocked; the text is still returned.
      }
      return { type: 'share', status: 'ok', text: prepared.text };
    },
    coastline: () => coastline(store, date, player),
    shell: (shellDate, stampId) => leaveShell(store, { date: shellDate, today, stampId, player }),
    shed: () => listShed(store, { today, player, isModerator: true }),
    submitShed: (width, height, shape) =>
      submitShedStencil(store, { today, player, width, height, shape, now: Date.now() }),
    shedShell: (stencilId) => leaveShedShell(store, { today, stencilId, player }),
    reviewShed: (stencilId, action) =>
      reviewShedStencil(store, { today, stencilId, action, isModerator: true }),
  };
}
