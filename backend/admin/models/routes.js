import express, { Router } from 'express';

const MAX_MODEL_BYTES = '25mb';

function sendError(res, status, error, field) {
  const body = { error };
  if (field) body.field = field;
  res.status(status).json(body);
}

function sendKnown(res, err) {
  if (err.code === 'STORAGE_OFF') {
    sendError(res, 503, 'Storage is not configured');
    return true;
  }
  if (err.code === 'BAD_GLB' || err.code === 'NO_GEOMETRY') {
    sendError(res, 422, err.message);
    return true;
  }
  if (err.code === 'NAME') {
    sendError(res, 400, err.message, 'name');
    return true;
  }
  if (err.code === 'TAKEN') {
    sendError(res, 409, err.message, 'name');
    return true;
  }
  if (err.code === 'NOT_FOUND') {
    sendError(res, 404, 'Model not found');
    return true;
  }
  if (err.code === 'IN_USE') {
    sendError(res, 409, err.message);
    return true;
  }
  if (err.code === 'STORE_FAILED') {
    sendError(res, 500, 'Could not store the model');
    return true;
  }
  if (err.code === 'LINK_FAILED') {
    sendError(res, 500, err.message || 'Could not create a download link');
    return true;
  }
  return false;
}

function readGlbBody(req, res, next) {
  express.raw({ type: 'model/gltf-binary', limit: MAX_MODEL_BYTES })(req, res, (err) => {
    if (!err) {
      next();
      return;
    }
    if (err.type === 'entity.too.large' || err.status === 413) {
      sendError(res, 413, 'Model is too large (max 25 MB)');
      return;
    }
    next(err);
  });
}

function asBuffer(body) {
  if (Buffer.isBuffer(body)) return body;
  return Buffer.alloc(0);
}

function fileNameFromQuery(filename) {
  const raw = typeof filename === 'string' ? filename.trim() : '';
  return raw.split(/[/\\]/).pop() || '';
}

export function createModelsRoutes({ projects, models, requirePermission }) {
  const router = Router();
  const projectModels = Router({ mergeParams: true });
  projectModels.use(requirePermission('projects'));

  projectModels.use(async (req, res, next) => {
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

  projectModels.get('/', async (req, res, next) => {
    try {
      const list = await models.list(req.params.projectId);
      res.json({ models: list });
    } catch (err) {
      if (!sendKnown(res, err)) next(err);
    }
  });

  projectModels.post('/', readGlbBody, async (req, res, next) => {
    try {
      const created = await models.create({
        projectId: req.params.projectId,
        name: req.query.name,
        buffer: asBuffer(req.body),
        originalFileName: fileNameFromQuery(req.query.filename),
        uploadedBy: req.user.login,
      });
      res.status(201).json({ model: created });
    } catch (err) {
      if (!sendKnown(res, err)) next(err);
    }
  });

  projectModels.put('/:modelId/file', readGlbBody, async (req, res, next) => {
    try {
      const updated = await models.replaceFile({
        projectId: req.params.projectId,
        modelId: req.params.modelId,
        buffer: asBuffer(req.body),
        originalFileName: fileNameFromQuery(req.query.filename),
      });
      res.json({ model: updated });
    } catch (err) {
      if (!sendKnown(res, err)) next(err);
    }
  });

  projectModels.patch('/:modelId', async (req, res, next) => {
    try {
      const updated = await models.rename({
        projectId: req.params.projectId,
        modelId: req.params.modelId,
        name: req.body?.name,
      });
      res.json({ model: updated });
    } catch (err) {
      if (!sendKnown(res, err)) next(err);
    }
  });

  projectModels.delete('/:modelId', async (req, res, next) => {
    try {
      await models.remove({ projectId: req.params.projectId, modelId: req.params.modelId });
      res.status(204).end();
    } catch (err) {
      if (!sendKnown(res, err)) next(err);
    }
  });

  projectModels.get('/:modelId/url', async (req, res, next) => {
    try {
      const url = await models.signedUrl(req.params.projectId, req.params.modelId);
      res.json({ url });
    } catch (err) {
      if (!sendKnown(res, err)) next(err);
    }
  });

  projectModels.get('/:modelId/file', async (req, res, next) => {
    try {
      const buffer = await models.readFile(req.params.projectId, req.params.modelId);
      res.setHeader('Content-Type', 'model/gltf-binary');
      res.setHeader('Cache-Control', 'private, max-age=60');
      res.send(buffer);
    } catch (err) {
      if (!sendKnown(res, err)) next(err);
    }
  });

  router.use('/projects/:projectId/models', projectModels);
  return router;
}
