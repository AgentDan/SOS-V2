import express, { Router } from 'express';

const QUESTION_JSON_LIMIT = '1mb';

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
    sendError(res, 409, err.message, err.field || 'id');
    return true;
  }
  if (err.code === 'NOT_FOUND') {
    sendError(res, 404, err.message || 'Question not found');
    return true;
  }
  if (err.code === 'IN_USE') {
    sendError(res, 409, err.message);
    return true;
  }
  return false;
}

function readQuestionBody(req, res, next) {
  express.json({ limit: QUESTION_JSON_LIMIT })(req, res, (err) => {
    if (!err) {
      next();
      return;
    }
    if (err.type === 'entity.too.large' || err.status === 413) {
      sendError(res, 413, 'Request body is too large');
      return;
    }
    next(err);
  });
}

export function createDialogueRoutes({ projects, dialogue, requirePermission }) {
  const router = Router();
  const projectDialogue = Router({ mergeParams: true });
  projectDialogue.use(requirePermission('projects'));

  projectDialogue.use(async (req, res, next) => {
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

  projectDialogue.get('/', async (req, res, next) => {
    try {
      const list = await dialogue.list(req.params.projectId);
      res.json({ questions: list });
    } catch (err) {
      if (!sendKnown(res, err)) next(err);
    }
  });

  projectDialogue.get('/need-keys', async (req, res, next) => {
    try {
      res.json({ keys: dialogue.listNeedKeys() });
    } catch (err) {
      if (!sendKnown(res, err)) next(err);
    }
  });

  projectDialogue.post('/questions', async (req, res, next) => {
    try {
      const created = await dialogue.create({
        projectId: req.params.projectId,
        id: req.body?.id,
        text: req.body?.text,
        phase: req.body?.phase,
      });
      res.status(201).json({ question: created });
    } catch (err) {
      if (!sendKnown(res, err)) next(err);
    }
  });

  projectDialogue.put('/questions/:questionId', readQuestionBody, async (req, res, next) => {
    try {
      const updated = await dialogue.save({
        projectId: req.params.projectId,
        questionId: req.params.questionId,
        body: req.body,
      });
      res.json({ question: updated });
    } catch (err) {
      if (!sendKnown(res, err)) next(err);
    }
  });

  projectDialogue.delete('/questions/:questionId', async (req, res, next) => {
    try {
      await dialogue.remove({
        projectId: req.params.projectId,
        questionId: req.params.questionId,
      });
      res.json({ ok: true });
    } catch (err) {
      if (!sendKnown(res, err)) next(err);
    }
  });

  router.use('/projects/:projectId/dialogue', projectDialogue);
  return router;
}
