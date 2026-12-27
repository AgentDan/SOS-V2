import { config } from '../config/index.js';
import { readCookie } from './cookies.js';
import { hasPermission } from './rights.js';

export function createAuthMiddleware({ sessions, users, authConfig = config.auth }) {
  async function resolveUser(req) {
    const token = readCookie(req, authConfig.cookieName);
    if (!token) return null;
    const session = await sessions.get(token);
    if (!session) return null;
    const user = await users.findById(session.userId);
    if (!user || user.disabled || user.status === 'disabled' || user.status === 'archived') return null;
    return { user, token, session };
  }

  async function requireLogin(req, res, next) {
    try {
      const resolved = await resolveUser(req);
      if (!resolved) {
        res.status(401).json({ error: 'Требуется вход' });
        return;
      }
      req.user = resolved.user;
      req.sessionToken = resolved.token;
      next();
    } catch (err) {
      next(err);
    }
  }

  function requireRole(...roles) {
    return (req, res, next) => {
      if (!req.user || !roles.includes(req.user.role)) {
        res.status(403).json({ error: 'Недостаточно прав' });
        return;
      }
      next();
    };
  }

  function requirePermission(permission) {
    return (req, res, next) => {
      if (!req.user) {
        res.status(401).json({ error: 'Требуется вход' });
        return;
      }
      if (!hasPermission(req.user.role, permission)) {
        res.status(403).json({ error: 'Недостаточно прав' });
        return;
      }
      next();
    };
  }

  return { requireLogin, requireRole, requirePermission, resolveUser };
}
