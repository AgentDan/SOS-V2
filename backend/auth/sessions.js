import path from 'node:path';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { atomicWriteJson, createWriteQueue, readJsonFile } from './atomic-write.js';

export function hashToken(token) {
  return createHash('sha256').update(String(token), 'utf8').digest('hex');
}

function hashesEqual(left, right) {
  const a = Buffer.from(String(left), 'utf8');
  const b = Buffer.from(String(right), 'utf8');
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export function createSessionStore(dataDir, options = {}) {
  const filePath = path.join(dataDir, 'sessions.json');
  const enqueue = createWriteQueue();
  const ttlMs = options.ttlMs;
  const now = options.now || (() => Date.now());

  async function load() {
    const data = await readJsonFile(filePath, { sessions: [] });
    const sessions = Array.isArray(data?.sessions) ? data.sessions : [];
    return { sessions };
  }

  async function save(data) {
    await atomicWriteJson(filePath, { sessions: data.sessions });
  }

  function isExpired(session) {
    const expires = Date.parse(session.expiresAt);
    return !Number.isFinite(expires) || expires <= now();
  }

  function findByTokenHash(sessions, tokenHash) {
    return sessions.find((session) => hashesEqual(session.tokenHash, tokenHash)) || null;
  }

  return {
    filePath,

    async create(userId) {
      const token = randomBytes(32).toString('hex');
      const tokenHash = hashToken(token);
      const createdAt = new Date(now()).toISOString();
      const expiresAt = new Date(now() + ttlMs).toISOString();
      await enqueue(async () => {
        const data = await load();
        data.sessions = data.sessions.filter((session) => !isExpired(session));
        data.sessions.push({ tokenHash, userId, createdAt, expiresAt });
        await save(data);
      });
      return { token, expiresAt };
    },

    async get(token) {
      if (typeof token !== 'string' || !/^[0-9a-f]{64}$/i.test(token)) return null;
      const tokenHash = hashToken(token);
      const data = await load();
      const session = findByTokenHash(data.sessions, tokenHash);
      if (!session) return null;
      if (isExpired(session)) {
        await enqueue(async () => {
          const latest = await load();
          latest.sessions = latest.sessions.filter(
            (item) => !hashesEqual(item.tokenHash, tokenHash) && !isExpired(item),
          );
          await save(latest);
        });
        return null;
      }
      return {
        userId: session.userId,
        createdAt: session.createdAt,
        expiresAt: session.expiresAt,
        tokenHash: session.tokenHash,
      };
    },

    async destroy(token) {
      if (typeof token !== 'string' || !token) return;
      const tokenHash = hashToken(token);
      await enqueue(async () => {
        const data = await load();
        const next = data.sessions.filter((session) => !hashesEqual(session.tokenHash, tokenHash));
        if (next.length !== data.sessions.length) {
          data.sessions = next;
          await save(data);
        }
      });
    },

    async destroyByUserId(userId, exceptTokenHash = null) {
      await enqueue(async () => {
        const data = await load();
        data.sessions = data.sessions.filter((session) => {
          if (session.userId !== userId) return true;
          if (exceptTokenHash && hashesEqual(session.tokenHash, exceptTokenHash)) return true;
          return false;
        });
        await save(data);
      });
    },

    async list() {
      const data = await load();
      return data.sessions.slice();
    },
  };
}
