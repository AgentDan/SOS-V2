import { Router } from 'express';
import { readLang } from '../../i18n/texts.js';
import { isUserActive, readUserTest } from '../../auth/users-store.js';
import { BAD_BODY, readAnswerBody, sendTurn } from '../../dialog/request.js';

const FORBIDDEN = { error: 'Недостаточно прав' };

function sendError(res, status, error) {
  res.status(status).json({ error });
}

function langFrom(req) {
  return readLang(req.query?.lang);
}

function isEligibleTestClient(user, projectId) {
  if (!user) return false;
  if (user.role !== 'client') return false;
  if (!readUserTest(user)) return false;
  if (!isUserActive(user)) return false;
  if (user.projectId !== projectId) return false;
  return true;
}

export function createTestClientsRoutes({ users, projects, dialog, requireRole }) {
  const router = Router();
  const projectClients = Router({ mergeParams: true });
  projectClients.use(requireRole('dev'));

  projectClients.use(async (req, res, next) => {
    try {
      const project = await projects.findById(req.params.projectId);
      if (!project) {
        sendError(res, 404, 'Project not found');
        return;
      }
      next();
    } catch (err) {
      next(err);
    }
  });

  async function loadTestClient(req, res) {
    const target = await users.findById(req.params.userId);
    if (!isEligibleTestClient(target, req.params.projectId)) {
      res.status(403).json(FORBIDDEN);
      return null;
    }
    return target;
  }

  projectClients.get('/', async (req, res, next) => {
    try {
      const list = await users.list();
      const clients = list
        .filter((user) => isEligibleTestClient(user, req.params.projectId))
        .map((user) => ({ id: user.id, login: user.login }));
      res.json({ clients });
    } catch (err) {
      next(err);
    }
  });

  projectClients.get('/:userId/start', async (req, res, next) => {
    try {
      const target = await loadTestClient(req, res);
      if (!target) return;
      await sendTurn(res, () => dialog.start({
        userId: target.id,
        projectId: req.params.projectId,
        lang: langFrom(req),
        login: target.login,
      }));
    } catch (err) {
      next(err);
    }
  });

  projectClients.post('/:userId/answer', async (req, res, next) => {
    try {
      const target = await loadTestClient(req, res);
      if (!target) return;
      const body = readAnswerBody(req.body);
      if (!body) {
        res.status(400).json(BAD_BODY);
        return;
      }
      await sendTurn(res, () => dialog.answer({
        userId: target.id,
        projectId: req.params.projectId,
        body,
        lang: langFrom(req),
        login: target.login,
      }));
    } catch (err) {
      next(err);
    }
  });

  projectClients.post('/:userId/reset', async (req, res, next) => {
    try {
      const target = await loadTestClient(req, res);
      if (!target) return;
      await sendTurn(res, () => dialog.restart({
        userId: target.id,
        projectId: req.params.projectId,
        lang: langFrom(req),
        login: target.login,
      }));
    } catch (err) {
      next(err);
    }
  });

  router.use('/projects/:projectId/test-clients', projectClients);
  return router;
}
