import { Router } from 'express';
import { readLang } from '../i18n/texts.js';
import { BAD_BODY, readAnswerBody, sendTurn } from './request.js';

const NO_PROJECT = { error: 'Пользователь не привязан к проекту' };

function langFrom(req) {
  return readLang(req.query?.lang);
}

function identity(req) {
  const userId = req.user?.id;
  const projectId = req.user?.projectId;
  const login = req.user?.login;
  return { userId, projectId, login };
}

export function createDialogRoutes({ service }) {
  const router = Router();

  router.use((req, res, next) => {
    if (!req.user?.projectId) {
      res.status(409).json(NO_PROJECT);
      return;
    }
    next();
  });

  router.get('/start', async (req, res) => {
    const { userId, projectId, login } = identity(req);
    await sendTurn(res, () => service.start({ userId, projectId, lang: langFrom(req), login }));
  });

  router.post('/answer', async (req, res) => {
    const body = readAnswerBody(req.body);
    if (!body) {
      res.status(400).json(BAD_BODY);
      return;
    }
    const { userId, projectId, login } = identity(req);
    await sendTurn(res, () => service.answer({ userId, projectId, body, lang: langFrom(req), login }));
  });

  router.post('/restart', async (req, res) => {
    const { userId, projectId, login } = identity(req);
    await sendTurn(res, () => service.restart({ userId, projectId, lang: langFrom(req), login }));
  });

  return router;
}
