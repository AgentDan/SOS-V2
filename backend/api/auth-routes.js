import { Router } from 'express';
import { hashPassword, verifyPassword, verifyPasswordAgainstDummy } from '../auth/passwords.js';
import { clearSessionCookie, readCookie, setSessionCookie } from '../auth/cookies.js';
import { permissionsFor } from '../auth/rights.js';

const LOGIN_ERROR = 'Неверный логин или пароль';
const LOCK_ERROR = 'Слишком много неудачных попыток входа. Попробуйте позже.';
const BAD_REQUEST = 'Некорректный запрос';

function roleAllowedForApp(app, role) {
  if (app === 'client') return role === 'client';
  if (app === 'admin') return role === 'dev' || role === 'admin';
  return false;
}

function clientAddress(req) {
  return req.ip || req.socket?.remoteAddress || 'unknown';
}

export function createAuthRoutes({
  users,
  sessions,
  guard,
  authConfig,
  requireLogin,
}) {
  const router = Router();
  const cookieMaxAge = Math.floor(authConfig.sessionTtlHours * 3600);

  router.post('/login', async (req, res, next) => {
    try {
      const login = typeof req.body?.login === 'string' ? req.body.login : '';
      const password = typeof req.body?.password === 'string' ? req.body.password : '';
      const app = req.body?.app;
      const ip = clientAddress(req);

      if (app !== 'client' && app !== 'admin') {
        res.status(400).json({ error: BAD_REQUEST });
        return;
      }

      if (guard.isLocked(ip, login)) {
        res.status(429).json({ error: LOCK_ERROR });
        return;
      }

      const user = login ? await users.findByLogin(login) : null;
      let passwordOk = false;
      if (user) {
        passwordOk = await verifyPassword(password, user.passwordHash);
      } else {
        await verifyPasswordAgainstDummy(password);
      }

      if (!user || !passwordOk || user.disabled || user.status === 'disabled' || user.status === 'archived') {
        guard.recordFailure(ip, login);
        res.status(401).json({ error: LOGIN_ERROR });
        return;
      }

      if (!roleAllowedForApp(app, user.role)) {
        guard.recordFailure(ip, login);
        res.status(401).json({ error: LOGIN_ERROR });
        return;
      }

      guard.recordSuccess(ip, login);
      await users.update(user.id, { lastLoginAt: new Date().toISOString() });
      const session = await sessions.create(user.id);
      setSessionCookie(res, req, authConfig.cookieName, session.token, cookieMaxAge);
      res.json({ login: user.login, role: user.role });
    } catch (err) {
      next(err);
    }
  });

  router.post('/logout', requireLogin, async (req, res, next) => {
    try {
      const token = req.sessionToken || readCookie(req, authConfig.cookieName);
      if (token) await sessions.destroy(token);
      clearSessionCookie(res, req, authConfig.cookieName);
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  });

  router.get('/me', requireLogin, (req, res) => {
    res.json({
      login: req.user.login,
      role: req.user.role,
      permissions: permissionsFor(req.user.role),
    });
  });

  return router;
}

export { hashPassword };
