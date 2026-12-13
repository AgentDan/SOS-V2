import { Router } from 'express';

export function createPublishRoutes({ requireRole }) {
  const router = Router();

  router.get('/publish/status', requireRole('dev'), (_req, res) => {
    res.json({ pending: [] });
  });

  return router;
}
