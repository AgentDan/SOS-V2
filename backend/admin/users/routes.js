import { Router } from 'express';
import { hashPassword } from '../../auth/passwords.js';
import { publicUser, readUserStatus, readUserTest, USER_ROLES, USER_STATUSES } from '../../auth/users-store.js';
import { pickLang } from '../../dialog/langs.js';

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

function readTestFlag(body) {
  if (!Object.prototype.hasOwnProperty.call(body, 'test')) return { present: false };
  if (typeof body.test !== 'boolean') {
    return { present: true, error: 'Test client must be true or false', field: 'test' };
  }
  return { present: true, value: body.test };
}

function actorMaySetTest(req) {
  return req.user?.role === 'dev';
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

const ROLE_RANK = { client: 1, admin: 2, dev: 3 };

function isDemotion(fromRole, toRole) {
  return (ROLE_RANK[toRole] || 0) < (ROLE_RANK[fromRole] || 0);
}

function isLastActiveDev(target, list) {
  if (!target || target.role !== 'dev' || readUserStatus(target) !== 'active') return false;
  const activeDevs = list.filter((user) => user.role === 'dev' && readUserStatus(user) === 'active');
  return activeDevs.length <= 1;
}

function readStatusPatch(body) {
  if (Object.prototype.hasOwnProperty.call(body, 'status')) {
    const status = typeof body.status === 'string' ? body.status.trim().toLowerCase() : '';
    if (!USER_STATUSES.includes(status)) {
      return { error: 'Choose Active, Disabled or Archived', field: 'status' };
    }
    return { value: status };
  }
  if (Object.prototype.hasOwnProperty.call(body, 'active')) {
    if (typeof body.active !== 'boolean') {
      return { error: 'Active must be true or false', field: 'active' };
    }
    return { value: body.active ? 'active' : 'disabled' };
  }
  if (Object.prototype.hasOwnProperty.call(body, 'disabled')) {
    if (typeof body.disabled !== 'boolean') {
      return { error: 'Disabled must be true or false', field: 'active' };
    }
    return { value: body.disabled ? 'disabled' : 'active' };
  }
  return { value: undefined };
}

function statusChangeError(status) {
  if (status === 'archived') return 'You cannot archive your own account';
  return 'You cannot disable your own account';
}

function lastDevStatusError(status) {
  if (status === 'archived') return 'You cannot archive the last active Dev';
  return 'You cannot disable the last active Dev';
}

async function resolveProjectId(projects, type, raw) {
  if (type !== 'client') {
    if (raw !== undefined && raw !== null && raw !== '') {
      return { error: 'Only a Client can be attached to a project', field: 'projectId' };
    }
    return { value: null };
  }
  if (raw === undefined || raw === null || raw === '') return { value: null };
  if (typeof raw !== 'string') {
    return { error: 'Choose one project or no project', field: 'projectId' };
  }
  if (!projects) return { error: 'This project does not exist', field: 'projectId' };
  const project = await projects.findById(raw);
  if (!project) return { error: 'This project does not exist', field: 'projectId' };
  return { value: project.id };
}

function findQuestion(list, id) {
  if (!id) return null;
  return (list || []).find((question) => question.id === id) || null;
}

function dialogStatus(profile) {
  if (profile?.done === true) return 'done';
  if (!profile || !Array.isArray(profile.answers) || profile.answers.length === 0) return 'not-started';
  return 'in-progress';
}

function questionTextFor(list, questionId) {
  const question = findQuestion(list, questionId);
  if (!question) return null;
  const text = pickLang(question.text, 'en');
  return text || null;
}

function currentQuestion(list, profile, status) {
  if (status === 'done') return null;
  const id = profile?.currentQuestionId;
  if (!id) return null;
  const question = findQuestion(list, id);
  if (!question) return { id, text: null };
  const text = pickLang(question.text, 'en');
  return { id: question.id, text: text || null };
}

function dialogSteps(profile, list) {
  const answers = Array.isArray(profile?.answers) ? profile.answers : [];
  return answers.map((answer) => ({
    questionId: answer.questionId,
    questionText: questionTextFor(list, answer.questionId),
    answerId: answer.answerId,
    answerLabel: answer.label,
    at: answer.at,
  }));
}

function turnQuestionId(turn) {
  if (typeof turn?.questionId === 'string' && turn.questionId) return turn.questionId;
  if (typeof turn?.summary?.questionId === 'string' && turn.summary.questionId) return turn.summary.questionId;
  return '';
}

function turnRecordedAnswer(turn, answer) {
  if (!turn || turn.undone === true) return false;
  if (turn.packetType === 'open') return false;
  if (turnQuestionId(turn) !== answer.questionId) return false;
  if (turn.summary?.understood === false) return false;
  const answerId = turn.summary?.answerId;
  if (answer.answerId && answerId && answerId !== answer.answerId) return false;
  return true;
}

export function createUsersRoutes({
  users,
  projects,
  sessions,
  authConfig,
  requirePermission,
  requireRole,
  profiles,
  questions,
  turns,
}) {
  const router = Router();
  router.use(requirePermission('users'));

  async function loadClientTarget(req, res) {
    const target = await users.findById(req.params.id);
    if (!target) {
      sendError(res, 404, 'User not found');
      return null;
    }
    if (target.role !== 'client') {
      sendError(res, 400, 'Only a Client has a dialog');
      return null;
    }
    return target;
  }

  router.get('/users', async (_req, res, next) => {
    try {
      const list = await users.list();
      res.json({ users: list.map(publicUser) });
    } catch (err) {
      next(err);
    }
  });

  router.get('/users/:id/dialog', async (req, res, next) => {
    try {
      const target = await loadClientTarget(req, res);
      if (!target) return;

      if (!target.projectId) {
        res.json({
          projectId: null,
          projectName: null,
          status: 'no-project',
          profile: null,
        });
        return;
      }

      const project = projects ? await projects.findById(target.projectId) : null;
      const profile = profiles ? await profiles.get(target.id, target.projectId) : null;
      const list = questions ? await questions.list(target.projectId) : [];
      const status = dialogStatus(profile);
      const steps = dialogSteps(profile, list);

      res.json({
        projectId: target.projectId,
        projectName: project?.name || null,
        status,
        startedAt: profile?.createdAt || null,
        updatedAt: profile?.updatedAt || null,
        answeredCount: steps.length,
        steps,
        current: currentQuestion(list, profile, status),
      });
    } catch (err) {
      next(err);
    }
  });

  router.post('/users/:id/dialog/step-back', requireRole('dev'), async (req, res, next) => {
    try {
      const target = await loadClientTarget(req, res);
      if (!target) return;

      if (!readUserTest(target)) {
        sendError(res, 403, 'Шаг назад доступен только для тестового клиента');
        return;
      }

      if (!target.projectId) {
        sendError(res, 409, 'This client has no project');
        return;
      }

      const profile = profiles ? await profiles.get(target.id, target.projectId) : null;
      const answers = Array.isArray(profile?.answers) ? profile.answers : [];
      if (!answers.length) {
        sendError(res, 409, 'Нет ответа, который можно отменить');
        return;
      }

      const lastAnswer = answers[answers.length - 1];
      const list = questions ? await questions.list(target.projectId) : [];
      if (!findQuestion(list, lastAnswer.questionId)) {
        sendError(res, 409, 'Вопрос последнего ответа больше нет в анкете');
        return;
      }

      const userTurns = turns ? await turns.listForUser(target.projectId, target.id) : [];
      const recorded = userTurns.find((turn) => turnRecordedAnswer(turn, lastAnswer));
      const fromAt = recorded?.at || lastAnswer.at;

      await profiles.save({
        ...profile,
        answers: answers.slice(0, -1),
        currentQuestionId: lastAnswer.questionId,
        done: false,
        createdAt: profile.createdAt,
      });

      if (turns && fromAt) {
        await turns.markUndoneFrom(target.projectId, target.id, fromAt);
      }

      res.json({
        ok: true,
        questionId: lastAnswer.questionId,
        answeredCount: answers.length - 1,
        startedAt: profile.createdAt || null,
      });
    } catch (err) {
      next(err);
    }
  });

  router.post('/users/:id/dialog/reset', async (req, res, next) => {
    try {
      const target = await loadClientTarget(req, res);
      if (!target) return;

      if (!target.projectId) {
        sendError(res, 409, 'This client has no project');
        return;
      }

      if (profiles) await profiles.reset(target.id, target.projectId);
      res.json({ ok: true });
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
      const projectChoice = await resolveProjectId(projects, type, body.projectId);
      if (projectChoice.error) {
        sendError(res, 400, projectChoice.error, projectChoice.field);
        return;
      }

      const testFlag = readTestFlag(body);
      if (testFlag.error) {
        sendError(res, 400, testFlag.error, testFlag.field);
        return;
      }
      if (testFlag.present && testFlag.value === true && !actorMaySetTest(req)) {
        sendError(res, 403, 'Недостаточно прав');
        return;
      }
      if (testFlag.present && testFlag.value === true && type !== 'client') {
        sendError(res, 400, 'Only a Client can be a test client', 'test');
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
          status: 'active',
          active: true,
          disabled: false,
          createdBy: req.user.login,
          projectId: projectChoice.value,
          test: type === 'client' && testFlag.present && testFlag.value === true,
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

      const body = req.body && typeof req.body === 'object' ? req.body : {};
      const hasType =
        Object.prototype.hasOwnProperty.call(body, 'type') ||
        Object.prototype.hasOwnProperty.call(body, 'role');
      const statusPatch = readStatusPatch(body);
      if (statusPatch.error) {
        sendError(res, 400, statusPatch.error, statusPatch.field);
        return;
      }
      const hasStatus = statusPatch.value !== undefined;
      const hasProject = Object.prototype.hasOwnProperty.call(body, 'projectId');
      const testFlag = readTestFlag(body);
      if (testFlag.error) {
        sendError(res, 400, testFlag.error, testFlag.field);
        return;
      }
      const hasTest = testFlag.present;

      if (!hasType && !hasStatus && !hasProject && !hasTest) {
        sendError(res, 400, 'Nothing to change');
        return;
      }

      if (hasTest && !actorMaySetTest(req)) {
        sendError(res, 403, 'Недостаточно прав');
        return;
      }

      const patch = {};
      let nextType = target.role;

      if (hasType) {
        const type = readType(body);
        const typeError = validateType(type);
        if (typeError) {
          sendError(res, 400, typeError, 'type');
          return;
        }
        if (target.role === 'dev' && type !== 'dev') {
          const list = await users.list();
          if (isLastActiveDev(target, list)) {
            sendError(res, 409, 'You cannot demote the last active Dev');
            return;
          }
        }
        if (target.id === req.user.id && isDemotion(target.role, type)) {
          sendError(res, 409, 'You cannot demote your own account');
          return;
        }
        patch.role = type;
        nextType = type;
      }

      if (hasProject || (hasType && nextType !== 'client')) {
        const projectChoice = await resolveProjectId(
          projects,
          nextType,
          hasProject ? body.projectId : null,
        );
        if (projectChoice.error) {
          sendError(res, 400, projectChoice.error, projectChoice.field);
          return;
        }
        patch.projectId = projectChoice.value;
      } else if (hasType && nextType === 'client' && target.role !== 'client') {
        patch.projectId = null;
      }

      if (hasStatus) {
        const nextStatus = statusPatch.value;
        const currentStatus = readUserStatus(target);
        if (nextStatus !== 'active' && target.id === req.user.id) {
          sendError(res, 409, statusChangeError(nextStatus));
          return;
        }
        if (nextStatus !== 'active' && currentStatus === 'active') {
          const list = await users.list();
          if (isLastActiveDev(target, list)) {
            sendError(res, 409, lastDevStatusError(nextStatus));
            return;
          }
        }
        patch.status = nextStatus;
      }

      if (nextType !== 'client') {
        patch.test = false;
      } else if (hasTest) {
        patch.test = testFlag.value;
      }

      const updated = await users.update(target.id, patch);
      if (hasStatus && patch.status !== 'active' && sessions) {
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
