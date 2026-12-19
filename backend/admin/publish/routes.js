import { Router } from 'express';

export function createPublishRoutes({ requirePermission }) {
  const router = Router();

  router.get('/publish/status', requirePermission('projects'), (_req, res) => {
    res.json({ pending: [] });
  });

  return router;
}
