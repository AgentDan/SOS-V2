import express, { Router } from 'express';

const MAX_MODEL_BYTES = '25mb';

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
    sendError(res, 409, err.message, err.field || 'sku');
    return true;
  }
  if (err.code === 'MODEL') {
    sendError(res, 422, err.message, err.field || 'modelId');
    return true;
  }
  if (err.code === 'TYPE') {
    sendError(res, 422, err.message, err.field || 'typeId');
    return true;
  }
  if (err.code === 'NOT_FOUND') {
    sendError(res, 404, err.message || 'Product not found');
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
  if (err.code === 'STORE_FAILED') {
    sendError(res, 500, 'Could not store the model');
    return true;
  }
  if (err.code === 'IN_USE') {
    sendError(res, 409, err.message);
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

export function createProductsRoutes({ projects, products, requirePermission }) {
  const router = Router();
  const projectProducts = Router({ mergeParams: true });
  projectProducts.use(requirePermission('catalog:manage'));

  projectProducts.use(async (req, res, next) => {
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

  projectProducts.get('/', async (req, res, next) => {
    try {
      const list = await products.list(req.params.projectId);
      res.json({ products: list });
    } catch (err) {
      if (!sendKnown(res, err)) next(err);
    }
  });

  projectProducts.post('/', async (req, res, next) => {
    try {
      const created = await products.create({
        projectId: req.params.projectId,
        body: req.body || {},
        createdBy: req.user.login,
      });
      res.status(201).json({ product: created });
    } catch (err) {
      if (!sendKnown(res, err)) next(err);
    }
  });

  projectProducts.patch('/:productId', async (req, res, next) => {
    try {
      const updated = await products.update({
        projectId: req.params.projectId,
        productId: req.params.productId,
        body: req.body || {},
      });
      res.json({ product: updated });
    } catch (err) {
      if (!sendKnown(res, err)) next(err);
    }
  });

  projectProducts.delete('/:productId', async (req, res, next) => {
    try {
      await products.remove({ projectId: req.params.projectId, productId: req.params.productId });
      res.status(204).end();
    } catch (err) {
      if (!sendKnown(res, err)) next(err);
    }
  });

  projectProducts.put('/:productId/model', readGlbBody, async (req, res, next) => {
    try {
      const product = await products.uploadModel({
        projectId: req.params.projectId,
        productId: req.params.productId,
        buffer: asBuffer(req.body),
        originalFileName: fileNameFromQuery(req.query.filename),
        uploadedBy: req.user.login,
      });
      res.json({ product });
    } catch (err) {
      if (!sendKnown(res, err)) next(err);
    }
  });

  projectProducts.delete('/:productId/model', async (req, res, next) => {
    try {
      await products.detachModel({
        projectId: req.params.projectId,
        productId: req.params.productId,
      });
      res.status(204).end();
    } catch (err) {
      if (!sendKnown(res, err)) next(err);
    }
  });

  router.use('/projects/:projectId/products', projectProducts);
  return router;
}
