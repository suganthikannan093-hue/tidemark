import { context, reddit } from '@devvit/web/server';
import type { Player } from '../../shared/service';

export async function currentPlayer(): Promise<Player | undefined> {
  const { userId } = context;
  if (!userId) {
    return undefined;
  }
  const username =
    context.username ?? (await reddit.getCurrentUsername()) ?? 'a beachcomber';
  return { userId, username };
}

export async function isCurrentModerator(
  username: string | undefined
): Promise<boolean> {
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
