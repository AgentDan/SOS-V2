import fs from 'node:fs';
import path from 'node:path';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { atomicWriteJson, readJsonFile } from './atomic-write.js';

export function hashToken(token) {
  return createHash('sha256').update(String(token), 'utf8').digest('hex');
}

function hashesEqual(left, right) {
  const a = Buffer.from(String(left), 'utf8');
  const b = Buffer.from(String(right), 'utf8');
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export function createSessionStore(sessionDir, options = {}) {
  const ttlMs = options.ttlMs;
  const now = options.now || (() => Date.now());

  function filePath(tokenHash) {
    return path.join(sessionDir, `${tokenHash}.json`);
  }

  function isExpired(session) {
    const expires = Date.parse(session.expiresAt);
    return !Number.isFinite(expires) || expires <= now();
  }

  async function readSession(tokenHash) {
    const session = await readJsonFile(filePath(tokenHash), null);
    if (!session || typeof session !== 'object' || Array.isArray(session)) return null;
    if (!hashesEqual(String(session.tokenHash || ''), tokenHash)) return null;
    return session;
  }

  async function removeSession(tokenHash) {
    await fs.promises.unlink(filePath(tokenHash)).catch((err) => {
      if (err.code !== 'ENOENT') throw err;
    });
  }

  return {
    sessionDir,

    async create(userId) {
      const token = randomBytes(32).toString('hex');
      const tokenHash = hashToken(token);
      const createdAt = new Date(now()).toISOString();
      const expiresAt = new Date(now() + ttlMs).toISOString();
      await fs.promises.mkdir(sessionDir, { recursive: true });
      await atomicWriteJson(filePath(tokenHash), {
        tokenHash,
        userId,
        createdAt,
        expiresAt,
      });
      return { token, expiresAt };
    },

    async get(token) {
      if (typeof token !== 'string' || !/^[0-9a-f]{64}$/i.test(token)) return null;
      const tokenHash = hashToken(token);
      const session = await readSession(tokenHash);
      if (!session) return null;
      if (isExpired(session)) {
        await removeSession(tokenHash);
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
      if (typeof token !== 'string' || !/^[0-9a-f]{64}$/i.test(token)) return;
      await removeSession(hashToken(token));
    },

    async destroyByUserId(userId, exceptTokenHash = null) {
      let names = [];
      try {
        names = await fs.promises.readdir(sessionDir);
      } catch (err) {
        if (err.code === 'ENOENT') return;
        throw err;
      }
      await Promise.all(
        names
          .filter((name) => name.endsWith('.json'))
          .map(async (name) => {
            const tokenHash = name.slice(0, -'.json'.length);
            if (exceptTokenHash && hashesEqual(tokenHash, exceptTokenHash)) return;
            const session = await readJsonFile(path.join(sessionDir, name), null);
            if (session?.userId === userId) await removeSession(tokenHash);
          }),
      );
    },
  };
}
