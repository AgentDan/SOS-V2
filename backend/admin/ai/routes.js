import { Router } from 'express';

function sendError(res, status, error, field) {
  const body = { error };
  if (field) body.field = field;
  res.status(status).json(body);
}

function sendKnown(res, err) {
  if (err.code === 'FIELD') {
    sendError(res, 400, err.message, err.field);
    return true;
  }
  return false;
}

export function createAiRoutes({ ai, requireRole }) {
  const router = Router();
  router.use(requireRole('dev', 'admin'));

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

  return router;
}
