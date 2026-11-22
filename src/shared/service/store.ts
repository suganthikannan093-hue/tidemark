/**
 * The small slice of Redis that Tidemark needs. The server adapts Devvit's
 * Redis client to this shape; tests and the local preview use the in-memory
 * version below, so the game rules run identically everywhere.
 */
export type ScoredMember = { member: string; score: number };

export type TideStore = {
  get(key: string): Promise<string | undefined>;
  set(key: string, value: string): Promise<void>;
  incrBy(key: string, by: number): Promise<number>;
  hGet(key: string, field: string): Promise<string | undefined>;
  hSet(key: string, field: string, value: string): Promise<void>;
  /** Sets the field only if it is missing. Returns true when this call wrote it. */
  hSetNX(key: string, field: string, value: string): Promise<boolean>;
  hDel(key: string, field: string): Promise<void>;
  hGetAll(key: string): Promise<Record<string, string>>;
  hIncrBy(key: string, field: string, by: number): Promise<number>;
  zAdd(key: string, member: string, score: number): Promise<void>;
  zIncrBy(key: string, member: string, by: number): Promise<number>;
  zScore(key: string, member: string): Promise<number | undefined>;
  /** Highest scores first. Ties keep insertion order. */
  zTop(key: string, count: number): Promise<ScoredMember[]>;
};

export type MemorySnapshot = {
  strings: Record<string, string>;
  hashes: Record<string, Record<string, string>>;
  zsets: Record<string, ScoredMember[]>;
};

export type MemoryStore = TideStore & { snapshot(): MemorySnapshot };

export function createMemoryStore(
  initial?: MemorySnapshot,
  onChange?: (snapshot: MemorySnapshot) => void
): MemoryStore {
  const strings = new Map<string, string>(Object.entries(initial?.strings ?? {}));
  const hashes = new Map<string, Map<string, string>>();
  for (const [key, fields] of Object.entries(initial?.hashes ?? {})) {
    hashes.set(key, new Map(Object.entries(fields)));
  }
  const zsets = new Map<string, ScoredMember[]>();
  for (const [key, members] of Object.entries(initial?.zsets ?? {})) {
    zsets.set(
      key,
      members.map((m) => ({ member: m.member, score: m.score }))
    );
  }

  const snapshot = (): MemorySnapshot => ({
    strings: Object.fromEntries(strings),
    hashes: Object.fromEntries(
      [...hashes.entries()].map(([key, fields]) => [key, Object.fromEntries(fields)])
    ),
    zsets: Object.fromEntries(
      [...zsets.entries()].map(([key, members]) => [key, members.map((m) => ({ ...m }))])
    ),
  });
  const changed = () => onChange?.(snapshot());

  const hash = (key: string): Map<string, string> => {
    let found = hashes.get(key);
    if (!found) {
      found = new Map();
      hashes.set(key, found);
    }
    return found;
  };
  const zset = (key: string): ScoredMember[] => {
    let found = zsets.get(key);
    if (!found) {
      found = [];
      zsets.set(key, found);
    }
    return found;
  };

  return {
    snapshot,
    async get(key) {
      return strings.get(key);
    },
    async set(key, value) {
      strings.set(key, value);
      changed();
    },
    async incrBy(key, by) {
      const next = (parseInt(strings.get(key) ?? '0', 10) || 0) + by;
      strings.set(key, String(next));
      changed();
      return next;
    },
    async hGet(key, field) {
      return hashes.get(key)?.get(field);
    },
    async hSet(key, field, value) {
      hash(key).set(field, value);
      changed();
    },
    async hSetNX(key, field, value) {
      const fields = hash(key);
      if (fields.has(field)) {
        return false;
      }
      fields.set(field, value);
      changed();
      return true;
    },
    async hDel(key, field) {
      hashes.get(key)?.delete(field);
      changed();
    },
    async hGetAll(key) {
      return Object.fromEntries(hashes.get(key) ?? new Map<string, string>());
    },
    async hIncrBy(key, field, by) {
      const fields = hash(key);
      const next = (parseInt(fields.get(field) ?? '0', 10) || 0) + by;
      fields.set(field, String(next));
      changed();
      return next;
    },
    async zAdd(key, member, score) {
      const members = zset(key);
      const found = members.find((m) => m.member === member);
      if (found) {
        found.score = score;
      } else {
        members.push({ member, score });
      }
      changed();
    },
    async zIncrBy(key, member, by) {
      const members = zset(key);
      const found = members.find((m) => m.member === member);
      if (found) {
        found.score += by;
        changed();
        return found.score;
      }
      members.push({ member, score: by });
      changed();
      return by;
    },
    async zScore(key, member) {
      return zsets.get(key)?.find((m) => m.member === member)?.score;
    },
    async zTop(key, count) {
      const members = [...(zsets.get(key) ?? [])];
      members.sort((a, b) => b.score - a.score);
      return members.slice(0, count).map((m) => ({ ...m }));
    },
  };
}
