import { Router } from 'express';
import { hashPassword } from '../../auth/passwords.js';
import { publicUser, USER_ROLES } from '../../auth/users-store.js';

const LOGIN_PATTERN = /^[A-Za-z0-9_-]+$/;

function sendError(res, status, error, field) {
  const body = { error };
  if (field) body.field = field;
  res.status(status).json(body);
}

function readType(body) {
  const raw = body?.type ?? body?.role;
  if (typeof raw !== 'string') return '';
  return raw.trim().toLowerCase();
}

function validateLoginValue(login) {
  if (typeof login !== 'string' || !login.trim()) {
    return 'Login is required';
  }
  const value = login.trim();
  if (value.length < 3 || value.length > 32) {
    return 'Login must be 3 to 32 characters';
  }
  if (!LOGIN_PATTERN.test(value)) {
    return 'Login may contain only letters, digits, - and _';
  }
  return null;
}

function validatePasswordValue(password, authConfig) {
  const min = authConfig?.minPasswordLength || 8;
  const max = authConfig?.maxPasswordLength || 256;
  if (typeof password !== 'string' || password.length < min) {
    return 'Password must be at least 8 characters';
  }
  if (password.length > max) {
    return 'Password is too long';
  }
  return null;
}

function validateType(type) {
  if (!USER_ROLES.includes(type)) return 'Choose Dev, Admin or Client';
  return null;
}

function actorMayManageType(actorRole, targetType) {
  if (actorRole === 'dev') return USER_ROLES.includes(targetType);
  if (actorRole === 'admin') return targetType === 'admin' || targetType === 'client';
  return false;
}

function isLastActiveDev(target, list) {
  if (!target || target.role !== 'dev' || target.active === false) return false;
  const activeDevs = list.filter((user) => user.role === 'dev' && user.active !== false);
  return activeDevs.length <= 1;
}

function readActivePatch(body) {
  if (Object.prototype.hasOwnProperty.call(body, 'active')) {
    if (typeof body.active !== 'boolean') {
      return { error: 'Active must be true or false', field: 'active' };
    }
    return { value: body.active };
  }
  if (Object.prototype.hasOwnProperty.call(body, 'disabled')) {
    if (typeof body.disabled !== 'boolean') {
      return { error: 'Disabled must be true or false', field: 'active' };
    }
    return { value: !body.disabled };
  }
  return { value: undefined };
}

export function createUsersRoutes({ users, sessions, authConfig, requireRole }) {
  const router = Router();
  router.use(requireRole('dev', 'admin'));

  router.get('/users', async (_req, res, next) => {
    try {
      const list = await users.list();
      res.json({ users: list.map(publicUser) });
    } catch (err) {
      next(err);
    }
  });

  router.post('/users', async (req, res, next) => {
    try {
      const body = req.body && typeof req.body === 'object' ? req.body : {};
      const login = typeof body.login === 'string' ? body.login.trim() : body.login;
      const password = body.password;
      const type = readType(body);

      const loginError = validateLoginValue(login);
      if (loginError) {
        sendError(res, 400, loginError, 'login');
        return;
      }
      const passwordError = validatePasswordValue(password, authConfig);
      if (passwordError) {
        sendError(res, 400, passwordError, 'password');
        return;
      }
      const typeError = validateType(type);
      if (typeError) {
        sendError(res, 400, typeError, 'type');
        return;
      }
      if (!actorMayManageType(req.user.role, type)) {
        sendError(res, 403, 'Admins can create only Admin and Client accounts');
        return;
      }

      const existing = await users.findByLogin(login);
      if (existing) {
        sendError(res, 409, 'This login is already taken', 'login');
        return;
      }

      const passwordHash = await hashPassword(password);
      try {
        const created = await users.create({
          login,
          role: type,
          passwordHash,
          active: true,
          disabled: false,
          createdBy: req.user.login,
        });
        res.status(201).json({ user: publicUser(created) });
      } catch (err) {
        if (err.code === 'LOGIN_TAKEN') {
          sendError(res, 409, 'This login is already taken', 'login');
          return;
        }
        throw err;
      }
    } catch (err) {
      next(err);
    }
  });

  router.patch('/users/:id', async (req, res, next) => {
    try {
      const target = await users.findById(req.params.id);
      if (!target) {
        sendError(res, 404, 'User not found');
        return;
      }

      if (!actorMayManageType(req.user.role, target.role)) {
        sendError(res, 403, 'Admins cannot change a Dev account');
        return;
      }

      const body = req.body && typeof req.body === 'object' ? req.body : {};
      const hasType =
        Object.prototype.hasOwnProperty.call(body, 'type') ||
        Object.prototype.hasOwnProperty.call(body, 'role');
      const activePatch = readActivePatch(body);
      if (activePatch.error) {
        sendError(res, 400, activePatch.error, activePatch.field);
        return;
      }
      const hasActive = activePatch.value !== undefined;

      if (!hasType && !hasActive) {
        sendError(res, 400, 'Nothing to change');
        return;
      }

      const patch = {};

      if (hasType) {
        const type = readType(body);
        const typeError = validateType(type);
        if (typeError) {
          sendError(res, 400, typeError, 'type');
          return;
        }
        if (!actorMayManageType(req.user.role, type)) {
          sendError(res, 403, 'Admins can assign only Admin or Client');
          return;
        }
        if (target.role === 'dev' && type !== 'dev') {
          const list = await users.list();
          if (isLastActiveDev(target, list)) {
            sendError(res, 409, 'You cannot demote the last active Dev');
            return;
          }
        }
        patch.role = type;
      }

      if (hasActive) {
        if (activePatch.value === false && target.id === req.user.id) {
          sendError(res, 409, 'You cannot disable your own account');
          return;
        }
        if (activePatch.value === false && target.active !== false) {
          const list = await users.list();
          if (isLastActiveDev(target, list)) {
            sendError(res, 409, 'You cannot disable the last active Dev');
            return;
          }
        }
        patch.active = activePatch.value;
      }

      const updated = await users.update(target.id, patch);
      if (hasActive && patch.active === false && sessions) {
        await sessions.destroyByUserId(target.id);
      }
      res.json({ user: publicUser(updated) });
    } catch (err) {
      next(err);
    }
  });

  router.post('/users/:id/password', async (req, res, next) => {
    try {
      const target = await users.findById(req.params.id);
      if (!target) {
        sendError(res, 404, 'User not found');
        return;
      }
      if (!actorMayManageType(req.user.role, target.role)) {
        sendError(res, 403, 'Admins cannot change a Dev account');
        return;
      }

      const password = req.body?.password;
      const passwordError = validatePasswordValue(password, authConfig);
      if (passwordError) {
        sendError(res, 400, passwordError, 'password');
        return;
      }

      const updated = await users.update(target.id, {
        passwordHash: await hashPassword(password),
      });
      if (sessions) await sessions.destroyByUserId(target.id);
      res.json({ user: publicUser(updated) });
    } catch (err) {
      next(err);
    }
  });

  router.delete('/users/:id', async (req, res, next) => {
    try {
      const target = await users.findById(req.params.id);
      if (!target) {
        sendError(res, 404, 'User not found');
        return;
      }
      if (!actorMayManageType(req.user.role, target.role)) {
        sendError(res, 403, 'Admins cannot delete a Dev account');
        return;
      }
      if (target.id === req.user.id) {
        sendError(res, 409, 'You cannot delete your own account');
        return;
      }
      const list = await users.list();
      if (isLastActiveDev(target, list)) {
        sendError(res, 409, 'You cannot delete the last active Dev');
        return;
      }
      await users.remove(target.id);
      if (sessions) await sessions.destroyByUserId(target.id);
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
