/**
 * Redis key layout. Values are JSON or integers. Only Reddit user ids,
 * usernames, scores, strokes, and puzzle shapes are stored; no other personal data.
 *
 *   tide:puzzles                 hash  date -> frozen Puzzle JSON (first request wins)
 *   tide:{date}:heritage         str   HeritageRock JSON used to build that day's beach
 *   tide:{date}:commits          hash  userId -> OfficialResult JSON
 *   tide:{date}:stamps           hash  stampId -> StoredStamp JSON
 *   tide:{date}:recent           zset  stampId -> commit time (ms)
 *   tide:{date}:shells           zset  stampId -> seashells received
 *   tide:{date}:shelled:{userId} hash  stampId -> '1' (shells this user gave)
 *   tide:{date}:hist             hash  shovel count -> players
 *   tide:{date}:shared           hash  userId -> '1' (result shared as a comment)
 *   tide:{date}:post             str   custom post id for that day's tide
 *   post:{postId}:date           str   the tide date a post plays
 *   user:{userId}:streak         str   consecutive official days
 *   user:{userId}:best           str   best streak
 *   user:{userId}:last           str   last official date
 */
export const keys = {
  puzzles: () => 'tide:puzzles',
  heritage: (date: string) => `tide:${date}:heritage`,
  commits: (date: string) => `tide:${date}:commits`,
  stamps: (date: string) => `tide:${date}:stamps`,
  recent: (date: string) => `tide:${date}:recent`,
  shells: (date: string) => `tide:${date}:shells`,
  shelled: (date: string, userId: string) => `tide:${date}:shelled:${userId}`,
  hist: (date: string) => `tide:${date}:hist`,
  shared: (date: string) => `tide:${date}:shared`,
  post: (date: string) => `tide:${date}:post`,
  postDate: (postId: string) => `post:${postId}:date`,
  streak: (userId: string) => `user:${userId}:streak`,
  best: (userId: string) => `user:${userId}:best`,
  last: (userId: string) => `user:${userId}:last`,
} as const;
