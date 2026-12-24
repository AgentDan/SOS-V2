import express, { Router } from 'express';
import { publicProject } from './store.js';
import {
  exportFileName,
  exportProjectBundle,
  importProjectBundle,
  wipeProject,
} from './transfer.js';

const MAX_IMPORT_BYTES = '200mb';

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

function sendKnown(res, err) {
  if (err.code === 'BAD_FILE' || err.code === 'NAME') {
    sendError(res, err.status || 400, err.message);
    return true;
  }
  if (err.code === 'STORAGE_OFF') {
    sendError(res, 503, 'Storage is not configured');
    return true;
  }
  if (err.code === 'BAD_GLB' || err.code === 'NO_GEOMETRY') {
    sendError(res, 422, err.message);
    return true;
  }
  if (err.code === 'LINK_FAILED') {
    sendError(res, 500, err.message || 'Could not load the model');
    return true;
  }
  if (err.code === 'STORE_FAILED') {
    sendError(res, 500, 'Could not store the model');
    return true;
  }
  if (err.code === 'BAD_SETTINGS') {
    sendError(res, 400, err.message || 'Lighting settings are invalid', err.field);
    return true;
  }
  return false;
}

function readImportBody(req, res, next) {
  express.raw({
    type: ['application/json', 'application/octet-stream', 'text/plain'],
    limit: MAX_IMPORT_BYTES,
  })(req, res, (err) => {
    if (!err) {
      next();
      return;
    }
    if (err.type === 'entity.too.large' || err.status === 413) {
      sendError(res, 413, 'Project file is too large (max 200 MB)');
      return;
    }
    next(err);
  });
}

function parseImportBody(body) {
  const text = Buffer.isBuffer(body) ? body.toString('utf8') : '';
  if (!text.trim()) {
    const error = new Error('This is not a project file');
    error.code = 'BAD_FILE';
    throw error;
  }
  try {
    return JSON.parse(text);
  } catch {
    const error = new Error('This is not a project file');
    error.code = 'BAD_FILE';
    throw error;
  }
}

async function countsFor(projectId, products, models, types) {
  const [productCount, modelCount, typeCount] = await Promise.all([
    products?.countByProject ? products.countByProject(projectId) : 0,
    models?.countByProject ? models.countByProject(projectId) : 0,
    types?.countByProject ? types.countByProject(projectId) : 0,
  ]);
  return { products: productCount, models: modelCount, types: typeCount };
}

export function createProjectsRoutes({ projects, users, models, products, types, dialogue, environment, journal, turns, requirePermission }) {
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

  router.post('/projects/import', readImportBody, async (req, res, next) => {
    try {
      const bundle = parseImportBody(req.body);
      const created = await importProjectBundle({
        bundle,
        createdBy: req.user.login,
        projects,
        products,
        types,
        models,
        dialogue,
        users,
        environment,
      });
      try {
        await environment?.attachDefault(created.id);
      } catch (err) {
        console.error(err?.message || 'Could not attach the default environment');
      }
      res.status(201).json({ project: publicProject(created) });
    } catch (err) {
      if (!sendKnown(res, err)) next(err);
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
        try {
          await environment?.attachDefault(created.id);
        } catch (err) {
          console.error(err?.message || 'Could not attach the default environment');
        }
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

  router.get('/projects/:id/export', async (req, res, next) => {
    try {
      const target = await projects.findById(req.params.id);
      if (!target) {
        sendError(res, 404, 'Project not found');
        return;
      }
      const bundle = await exportProjectBundle({
        project: target,
        products,
        types,
        models,
        dialogue,
        environment,
      });
      res.setHeader('Content-Disposition', `attachment; filename="${exportFileName(target.name)}"`);
      res.json(bundle);
    } catch (err) {
      if (!sendKnown(res, err)) next(err);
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
      await wipeProject({
        projectId: target.id,
        projects,
        products,
        models,
        types,
        dialogue,
        users,
        environment,
      });
      if (environment?.removeProject) await environment.removeProject(target.id);
      if (journal?.removeProject) await journal.removeProject(target.id);
      if (turns?.removeProject) await turns.removeProject(target.id);
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
