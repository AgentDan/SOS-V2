export function createLoginGuard({ maxFailures, lockMinutes, now = () => Date.now() }) {
  const attempts = new Map();

  function makeKey(ip, login) {
    return `${ip || 'unknown'}|${String(login || '').trim().toLowerCase()}`;
  }

  function current(ip, login) {
    const key = makeKey(ip, login);
    const entry = attempts.get(key);
    if (!entry) return { key, entry: null };
    if (entry.lockedUntil && entry.lockedUntil <= now()) {
      attempts.delete(key);
      return { key, entry: null };
    }
    return { key, entry };
  }

  return {
    isLocked(ip, login) {
      const { entry } = current(ip, login);
      return Boolean(entry?.lockedUntil && entry.lockedUntil > now());
    },

    recordFailure(ip, login) {
      const { key, entry } = current(ip, login);
      const next = entry ? { ...entry } : { failures: 0, lockedUntil: 0 };
      next.failures += 1;
      if (next.failures >= maxFailures) {
        next.lockedUntil = now() + lockMinutes * 60 * 1000;
      }
      attempts.set(key, next);
      return next;
    },

    recordSuccess(ip, login) {
      attempts.delete(makeKey(ip, login));
    },
  };
}
