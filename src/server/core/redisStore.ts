import { redis } from '@devvit/web/server';
import type { TideStore } from '../../shared/service';

/** Devvit Redis, narrowed to the operations the shared game service uses. */
export const redisStore: TideStore = {
  get: (key) => redis.get(key),
  set: async (key, value) => {
    await redis.set(key, value);
  },
  incrBy: (key, by) => redis.incrBy(key, by),
  hGet: (key, field) => redis.hGet(key, field),
  hSet: async (key, field, value) => {
    await redis.hSet(key, { [field]: value });
  },
  hSetNX: async (key, field, value) => (await redis.hSetNX(key, field, value)) === 1,
  hDel: async (key, field) => {
    await redis.hDel(key, [field]);
  },
  hGetAll: (key) => redis.hGetAll(key),
  hIncrBy: (key, field, by) => redis.hIncrBy(key, field, by),
  zAdd: async (key, member, score) => {
    await redis.zAdd(key, { member, score });
  },
  zIncrBy: (key, member, by) => redis.zIncrBy(key, member, by),
  zScore: (key, member) => redis.zScore(key, member),
  zTop: async (key, count) => {
    if (count <= 0) {
      return [];
    }
    return redis.zRange(key, 0, count - 1, { by: 'rank', reverse: true });
  },
};
