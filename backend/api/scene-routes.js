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
    sendError(res, 404, 'Model not found');
    return true;
  }
  if (err.code === 'LINK_FAILED') {
    sendError(res, 500, err.message || 'Could not load the model');
    return true;
  }
  return false;
}

export function createClientSceneRoutes({ findProduct, readModelFile }) {
  const router = Router();

  router.use((req, res, next) => {
    if (!req.user?.projectId) {
      res.status(409).json(NO_PROJECT);
      return;
    }
    next();
  });

  router.get('/models/:productId/file', async (req, res, next) => {
    try {
      const product = await findProduct(req.user.projectId, req.params.productId);
      if (!product || !product.modelId) {
        sendError(res, 404, 'Model not found');
        return;
      }
      const buffer = await readModelFile(req.user.projectId, product.modelId);
      res.setHeader('Content-Type', 'model/gltf-binary');
      res.setHeader('Cache-Control', 'private, max-age=60');
      res.send(buffer);
    } catch (err) {
      if (!sendKnown(res, err)) next(err);
    }
  });

  return router;
}
