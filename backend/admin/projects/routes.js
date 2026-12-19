import { Router } from 'express';
import { publicProject } from './store.js';

function sendError(res, status, error, field) {
  const body = { error };
  if (field) body.field = field;
  res.status(status).json(body);
}

function validateName(name) {
  if (typeof name !== 'string' || !name.trim()) return 'Project name is required';
  const value = name.trim();
  if (value.length > 80) return 'Project name must be 80 characters or fewer';
  return null;
}

async function countsFor(projectId, products, models, types) {
  const [productCount, modelCount, typeCount] = await Promise.all([
    products?.countByProject ? products.countByProject(projectId) : 0,
    models?.countByProject ? models.countByProject(projectId) : 0,
    types?.countByProject ? types.countByProject(projectId) : 0,
  ]);
  return { products: productCount, models: modelCount, types: typeCount };
}

export function createProjectsRoutes({ projects, users, models, products, types, dialogue, requirePermission }) {
  const router = Router();
  router.use(requirePermission('projects'));

  router.get('/projects', async (_req, res, next) => {
    try {
      const list = await projects.list();
      const withCounts = await Promise.all(list.map(async (project) => ({
        ...publicProject(project),
        counts: await countsFor(project.id, products, models, types),
      })));
      res.json({ projects: withCounts });
    } catch (err) {
      next(err);
    }
  });

  router.post('/projects', async (req, res, next) => {
    try {
      const name = req.body?.name;
      const nameError = validateName(name);
      if (nameError) {
        sendError(res, 400, nameError, 'name');
        return;
      }
      const existing = await projects.findByName(name);
      if (existing) {
        sendError(res, 409, 'This project name is already taken', 'name');
        return;
      }
      try {
        const created = await projects.create({ name, createdBy: req.user.login });
        res.status(201).json({ project: publicProject(created) });
      } catch (err) {
        if (err.code === 'PROJECT_TAKEN') {
          sendError(res, 409, 'This project name is already taken', 'name');
          return;
        }
        throw err;
      }
    } catch (err) {
      next(err);
    }
  });

  router.patch('/projects/:id', async (req, res, next) => {
    try {
      const target = await projects.findById(req.params.id);
      if (!target) {
        sendError(res, 404, 'Project not found');
        return;
      }
      const name = req.body?.name;
      const nameError = validateName(name);
      if (nameError) {
        sendError(res, 400, nameError, 'name');
        return;
      }
      const existing = await projects.findByName(name);
      if (existing && existing.id !== target.id) {
        sendError(res, 409, 'This project name is already taken', 'name');
        return;
      }
      try {
        const updated = await projects.update(target.id, { name });
        res.json({ project: publicProject(updated) });
      } catch (err) {
        if (err.code === 'PROJECT_TAKEN') {
          sendError(res, 409, 'This project name is already taken', 'name');
          return;
        }
        throw err;
      }
    } catch (err) {
      next(err);
    }
  });

  router.delete('/projects/:id', async (req, res, next) => {
    try {
      const target = await projects.findById(req.params.id);
      if (!target) {
        sendError(res, 404, 'Project not found');
        return;
      }
      if (products?.removeProject) await products.removeProject(target.id);
      if (models?.removeProject) await models.removeProject(target.id);
      if (types?.removeProject) await types.removeProject(target.id);
      if (dialogue?.removeProject) await dialogue.removeProject(target.id);
      if (users?.clearProject) await users.clearProject(target.id);
      await projects.remove(target.id);
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
