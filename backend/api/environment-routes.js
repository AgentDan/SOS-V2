import { Router } from 'express';

const NO_PROJECT = { error: 'Пользователь не привязан к проекту' };

function sendError(res, status, error) {
  res.status(status).json({ error });
}

function sendKnown(res, err) {
  if (err.code === 'STORAGE_OFF') {
    sendError(res, 503, 'Storage is not configured');
    return true;
  }
  if (err.code === 'NOT_FOUND') {
    sendError(res, 404, err.message || 'Environment not found');
    return true;
  }
  if (err.code === 'LINK_FAILED') {
    sendError(res, 500, err.message || 'Could not load the model');
    return true;
  }
  return false;
}

export function createClientEnvironmentRoutes({ environment }) {
  const router = Router();

  router.use((req, res, next) => {
    if (!req.user?.projectId) {
      res.status(409).json(NO_PROJECT);
      return;
    }
    next();
  });

  router.get('/', async (req, res, next) => {
    try {
      let current = await environment.get(req.user.projectId);
      if (!current) current = await environment.attachDefault(req.user.projectId);
      if (!current) {
        sendError(res, 404, 'Environment not found');
        return;
      }
      res.json({
        lighting: current.lighting,
        surroundings: current.surroundings,
      });
    } catch (err) {
      if (!sendKnown(res, err)) next(err);
    }
  });

  router.get('/file', async (req, res, next) => {
    try {
      const buffer = await environment.readFile(req.user.projectId);
      res.setHeader('Content-Type', 'model/gltf-binary');
      res.setHeader('Cache-Control', 'private, max-age=60');
      res.send(buffer);
    } catch (err) {
      if (!sendKnown(res, err)) next(err);
    }
  });

  return router;
}
