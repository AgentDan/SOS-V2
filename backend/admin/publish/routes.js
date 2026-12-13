import { Router } from 'express';

export function createPublishRoutes({ requireRole }) {
  const router = Router();
  router.use(requireRole('dev'));

  router.get('/publish/status', (_req, res) => {
    res.json({ pending: [] });
  });

  return router;
}
