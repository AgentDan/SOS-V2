import { Router } from 'express';
import { readLang } from '../i18n/texts.js';
import { DialogFault } from './service.js';

const NO_PROJECT = { error: 'Пользователь не привязан к проекту' };
const BAD_BODY = { error: 'Некорректный запрос' };
const UNEXPECTED = { error: 'Не удалось выполнить запрос' };

function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function langFrom(req) {
  return readLang(req.query?.lang);
}

function readAnswerBody(body) {
  if (!isPlainObject(body) || typeof body.type !== 'string') return null;
  if (body.type === 'form') {
    if (typeof body.questionId !== 'string') return null;
    if (typeof body.form !== 'string') return null;
    if (typeof body.value !== 'string') return null;
    return {
      type: 'form',
      questionId: body.questionId,
      form: body.form,
      value: body.value,
    };
  }
  if (body.type === 'text') {
    if (typeof body.text !== 'string') return null;
    return { type: 'text', text: body.text };
  }
  return null;
}

function identity(req) {
  const userId = req.user?.id;
  const projectId = req.user?.projectId;
  const login = req.user?.login;
  return { userId, projectId, login };
}

async function sendTurn(res, work) {
  try {
    const state = await work();
    res.json(state);
  } catch (err) {
    if (err instanceof DialogFault) {
      res.status(err.status).json(err.payload);
      return;
    }
    res.status(500).json(UNEXPECTED);
  }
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
