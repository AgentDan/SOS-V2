import { Router } from 'express';

function sendError(res, status, error, field) {
  const body = { error };
  if (field) body.field = field;
  res.status(status).json(body);
}

function sendKnown(res, err) {
  if (err.code === 'RATE') {
    sendError(res, 429, err.message);
    return true;
  }
  if (err.code === 'FIELD') {
    sendError(res, 400, err.message, err.field);
    return true;
  }
  return false;
}

export function createAiRoutes({ ai, requirePermission }) {
  const router = Router();
  router.use(requirePermission('ai:manage'));

  router.get('/ai', async (_req, res, next) => {
    try {
      res.json({ ai: await ai.get() });
    } catch (err) {
      next(err);
    }
  });

  router.patch('/ai', async (req, res, next) => {
    try {
      const body = req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? req.body : {};
      const patch = { updatedBy: req.user.login };
      if (Object.prototype.hasOwnProperty.call(body, 'model')) patch.model = body.model;
      if (Object.prototype.hasOwnProperty.call(body, 'enabled')) patch.enabled = body.enabled;
      if (Object.prototype.hasOwnProperty.call(body, 'highConfidence')) patch.highConfidence = body.highConfidence;
      if (Object.prototype.hasOwnProperty.call(body, 'mediumConfidence')) patch.mediumConfidence = body.mediumConfidence;
      if (Object.prototype.hasOwnProperty.call(body, 'waitSeconds')) patch.waitSeconds = body.waitSeconds;
      res.json({ ai: await ai.update(patch) });
    } catch (err) {
      if (!sendKnown(res, err)) next(err);
    }
  });

  router.post('/ai/check', async (_req, res, next) => {
    try {
      res.json(await ai.check());
    } catch (err) {
      if (!sendKnown(res, err)) next(err);
    }
  });

  router.post('/ai/try', async (req, res, next) => {
    try {
      const body = req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? req.body : {};
      res.json(await ai.tryPhrase({
        phrase: body.phrase,
        options: body.options,
        login: req.user.login,
      }));
    } catch (err) {
      if (!sendKnown(res, err)) next(err);
    }
  });

  return router;
}
