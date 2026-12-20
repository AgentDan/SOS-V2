import { Router } from 'express';

const DEFAULT_LIMIT = 50;
const MAX_LIMIT = 200;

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

export function parseJournalLimit(value) {
  if (value === undefined || value === null || value === '') return DEFAULT_LIMIT;
  if (typeof value !== 'string' && typeof value !== 'number') {
    const error = new Error('Limit must be a whole number from 1 to 200');
    error.code = 'FIELD';
    error.field = 'limit';
    throw error;
  }
  const text = String(value).trim();
  if (!/^[0-9]+$/.test(text)) {
    const error = new Error('Limit must be a whole number from 1 to 200');
    error.code = 'FIELD';
    error.field = 'limit';
    throw error;
  }
  const limit = Number(text);
  if (!Number.isInteger(limit) || limit < 1 || limit > MAX_LIMIT) {
    const error = new Error('Limit must be a whole number from 1 to 200');
    error.code = 'FIELD';
    error.field = 'limit';
    throw error;
  }
  return limit;
}

export function parseJournalBefore(value) {
  if (value === undefined || value === null || value === '') return null;
  if (typeof value !== 'string') {
    const error = new Error('Before must be an ISO time');
    error.code = 'FIELD';
    error.field = 'before';
    throw error;
  }
  const text = value.trim();
  if (!text) return null;
  const date = new Date(text);
  if (Number.isNaN(date.getTime()) || !/^\d{4}-\d{2}-\d{2}T/.test(text)) {
    const error = new Error('Before must be an ISO time');
    error.code = 'FIELD';
    error.field = 'before';
    throw error;
  }
  return date.toISOString();
}

export function createJournalRoutes({ projects, journal, requirePermission }) {
  const router = Router();
  const projectJournal = Router({ mergeParams: true });
  projectJournal.use(requirePermission('projects'));

  projectJournal.use(async (req, res, next) => {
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

  projectJournal.get('/', async (req, res, next) => {
    try {
      const limit = parseJournalLimit(req.query.limit);
      const before = parseJournalBefore(req.query.before);
      const page = await journal.list(req.params.projectId, { limit, before });
      res.json({ entries: page.entries, hasMore: page.hasMore });
    } catch (err) {
      if (!sendKnown(res, err)) next(err);
    }
  });

  router.use('/projects/:projectId/journal', projectJournal);
  return router;
}
