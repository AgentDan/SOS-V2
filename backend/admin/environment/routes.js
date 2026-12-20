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
  if (err.code === 'NOT_FOUND') {
    sendError(res, 404, err.message || 'Environment not found');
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
  if (err.code === 'BAD_SETTINGS') {
    sendError(res, 400, err.message || 'Lighting settings are invalid', err.field);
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

export function createEnvironmentRoutes({ projects, environment, requirePermission }) {
  const router = Router();
  const projectEnvironment = Router({ mergeParams: true });
  projectEnvironment.use(requirePermission('projects'));

  projectEnvironment.use(async (req, res, next) => {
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

  projectEnvironment.get('/', async (req, res, next) => {
    try {
      let current = await environment.get(req.params.projectId);
      if (!current) current = await environment.attachDefault(req.params.projectId);
      res.json({ environment: current });
    } catch (err) {
      if (!sendKnown(res, err)) next(err);
    }
  });

  projectEnvironment.put('/file', readGlbBody, async (req, res, next) => {
    try {
      const updated = await environment.replace({
        projectId: req.params.projectId,
        buffer: asBuffer(req.body),
        originalFileName: fileNameFromQuery(req.query.filename),
        uploadedBy: req.user.login,
      });
      res.json({ environment: updated });
    } catch (err) {
      if (!sendKnown(res, err)) next(err);
    }
  });

  projectEnvironment.patch('/settings', async (req, res, next) => {
    try {
      const updated = await environment.updateSettings(req.params.projectId, req.body || {});
      res.json({ environment: updated });
    } catch (err) {
      if (!sendKnown(res, err)) next(err);
    }
  });

  projectEnvironment.post('/restore-default', async (req, res, next) => {
    try {
      const restored = await environment.restoreDefault(req.params.projectId);
      res.json({ environment: restored });
    } catch (err) {
      if (!sendKnown(res, err)) next(err);
    }
  });

  projectEnvironment.get('/url', async (req, res, next) => {
    try {
      const url = await environment.signedUrl(req.params.projectId);
      res.json({ url });
    } catch (err) {
      if (!sendKnown(res, err)) next(err);
    }
  });

  projectEnvironment.get('/file', async (req, res, next) => {
    try {
      const buffer = await environment.readFile(req.params.projectId);
      res.setHeader('Content-Type', 'model/gltf-binary');
      res.setHeader('Cache-Control', 'private, max-age=60');
      res.send(buffer);
    } catch (err) {
      if (!sendKnown(res, err)) next(err);
    }
  });

  router.use('/projects/:projectId/environment', projectEnvironment);
  return router;
}
