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
  if (err.code === 'TAKEN') {
    sendError(res, 409, err.message, err.field || 'name');
    return true;
  }
  if (err.code === 'NOT_FOUND') {
    sendError(res, 404, err.message || 'Type not found');
    return true;
  }
  if (err.code === 'IN_USE') {
    sendError(res, 409, err.message);
    return true;
  }
  return false;
}

export function createTypesRoutes({ projects, types, requirePermission }) {
  const router = Router();
  const projectTypes = Router({ mergeParams: true });
  projectTypes.use(requirePermission('catalog:manage'));

  projectTypes.use(async (req, res, next) => {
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

  projectTypes.get('/', async (req, res, next) => {
    try {
      const list = await types.list(req.params.projectId);
      res.json({ types: list });
    } catch (err) {
      if (!sendKnown(res, err)) next(err);
    }
  });

  projectTypes.post('/', async (req, res, next) => {
    try {
      const created = await types.create({
        projectId: req.params.projectId,
        name: req.body?.name,
        createdBy: req.user.login,
      });
      res.status(201).json({ type: created });
    } catch (err) {
      if (!sendKnown(res, err)) next(err);
    }
  });

  projectTypes.patch('/:typeId', async (req, res, next) => {
    try {
      const updated = await types.rename({
        projectId: req.params.projectId,
        typeId: req.params.typeId,
        name: req.body?.name,
      });
      res.json({ type: updated });
    } catch (err) {
      if (!sendKnown(res, err)) next(err);
    }
  });

  projectTypes.delete('/:typeId', async (req, res, next) => {
    try {
      await types.remove({ projectId: req.params.projectId, typeId: req.params.typeId });
      res.status(204).end();
    } catch (err) {
      if (!sendKnown(res, err)) next(err);
    }
  });

  router.use('/projects/:projectId/types', projectTypes);
  return router;
}
