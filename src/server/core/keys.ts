/**
 * Redis key scheme for Tidemark.
 *
 *   tide:{date}:commit:{userId}   official result JSON
 *   tide:{date}:coastline         JSON array of coastline stamps
 *   tide:{date}:shells:{stampId}  seashell like count
 *   tide:{date}:post              custom post id for today's tide
 *   user:{userId}:streak          consecutive official days
 *   user:{userId}:last            last official date
 *   ugc:queue                     JSON list of pending / accepted marks
 *   ugc:{id}                      a single Stencil Shed submission
 *
 * All values are JSON or integers. No PII is stored — only Reddit user
 * ids, usernames, scores, and shapes.
 */

export const redisKeys = {
  commit: (date: string, userId: string) => `tide:${date}:commit:${userId}`,
  coastline: (date: string) => `tide:${date}:coastline`,
  shells: (date: string, stampId: string) => `tide:${date}:shells:${stampId}`,
  post: (date: string) => `tide:${date}:post`,
  streak: (userId: string) => `user:${userId}:streak`,
  lastOfficial: (userId: string) => `user:${userId}:last`,
  ugcQueue: () => 'ugc:queue',
  ugc: (id: string) => `ugc:${id}`,
} as const;
