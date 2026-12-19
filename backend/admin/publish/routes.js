import { Router } from 'express';

export function createPublishRoutes({ requirePermission }) {
  const router = Router();

  router.get('/publish/status', requirePermission('publish:view'), (_req, res) => {
    res.json({ pending: [] });
  });

  return router;
}
