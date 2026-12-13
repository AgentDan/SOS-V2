import { Router } from 'express';
import { hashPassword } from '../../auth/passwords.js';
import { hashToken } from '../../auth/sessions.js';
import { publicUser } from '../../auth/users-store.js';
import {
  ROLE_RANK,
  canManageRole,
  validateLogin,
  validatePassword,
  validateRole,
} from '../../auth/validate.js';

export function createUsersRoutes({ users, sessions, authConfig, requireRole }) {
  const router = Router();
  router.use(requireRole('dev'));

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
      const login = req.body?.login;
      const password = req.body?.password;
      const role = req.body?.role;

      const loginError = validateLogin(login, authConfig);
      if (loginError) {
        res.status(400).json({ error: loginError });
        return;
      }
      const passwordError = validatePassword(password, authConfig);
      if (passwordError) {
        res.status(400).json({ error: passwordError });
        return;
      }
      const roleError = validateRole(role);
      if (roleError) {
        res.status(400).json({ error: roleError });
        return;
      }
      if (!canManageRole(req.user.role, role)) {
        res.status(403).json({ error: 'Недостаточно прав' });
        return;
      }

      const existing = await users.findByLogin(login);
      if (existing) {
        res.status(409).json({ error: 'Логин уже занят' });
        return;
      }

      const passwordHash = await hashPassword(password);
      try {
        const created = await users.create({
          login,
          role,
          passwordHash,
          disabled: false,
        });
        res.status(201).json({ user: publicUser(created) });
      } catch (err) {
        if (err.code === 'LOGIN_TAKEN') {
          res.status(409).json({ error: 'Логин уже занят' });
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
        res.status(404).json({ error: 'Пользователь не найден' });
        return;
      }

      if (!canManageRole(req.user.role, target.role)) {
        res.status(403).json({ error: 'Недостаточно прав' });
        return;
      }

      const patch = {};
      const body = req.body && typeof req.body === 'object' ? req.body : {};
      const hasRole = Object.prototype.hasOwnProperty.call(body, 'role');
      const hasDisabled = Object.prototype.hasOwnProperty.call(body, 'disabled');
      const hasPassword = Object.prototype.hasOwnProperty.call(body, 'password');

      if (!hasRole && !hasDisabled && !hasPassword) {
        res.status(400).json({ error: 'Нет данных для изменения' });
        return;
      }

      if (hasRole) {
        const roleError = validateRole(body.role);
        if (roleError) {
          res.status(400).json({ error: roleError });
          return;
        }
        if (!canManageRole(req.user.role, body.role)) {
          res.status(403).json({ error: 'Недостаточно прав' });
          return;
        }
        if (target.id === req.user.id && ROLE_RANK[body.role] < ROLE_RANK[target.role]) {
          res.status(403).json({ error: 'Нельзя понизить самого себя' });
          return;
        }
        patch.role = body.role;
      }

      if (hasDisabled) {
        if (typeof body.disabled !== 'boolean') {
          res.status(400).json({ error: 'Поле disabled должно быть логическим' });
          return;
        }
        if (target.id === req.user.id && body.disabled === true) {
          res.status(403).json({ error: 'Нельзя отключить самого себя' });
          return;
        }
        patch.disabled = body.disabled;
      }

      if (hasPassword) {
        const passwordError = validatePassword(body.password, authConfig);
        if (passwordError) {
          res.status(400).json({ error: passwordError });
          return;
        }
        patch.passwordHash = await hashPassword(body.password);
      }

      const updated = await users.update(target.id, patch);
      if (hasPassword && sessions) {
        const except = target.id === req.user.id && req.sessionToken
          ? hashToken(req.sessionToken)
          : null;
        await sessions.destroyByUserId(target.id, except);
      }
      if (hasDisabled && patch.disabled === true && sessions) {
        await sessions.destroyByUserId(target.id);
      }
      res.json({ user: publicUser(updated) });
    } catch (err) {
      next(err);
    }
  });

  router.delete('/users/:id', async (req, res, next) => {
    try {
      const target = await users.findById(req.params.id);
      if (!target) {
        res.status(404).json({ error: 'Пользователь не найден' });
        return;
      }
      if (target.id === req.user.id) {
        res.status(403).json({ error: 'Нельзя удалить самого себя' });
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
