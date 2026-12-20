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

export function createTranslateRoutes({ translate, requirePermission }) {
  const router = Router();
  router.post('/translate', requirePermission('projects'), async (req, res, next) => {
    try {
      const body = req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? req.body : {};
      res.json(await translate.translate({
        items: body.items,
        login: req.user.login,
      }));
    } catch (err) {
      if (!sendKnown(res, err)) next(err);
    }
  });
  return router;
}
