import { Router } from 'express';
import { createUsersRoutes } from './users/index.js';
import { createPublishRoutes } from './publish/index.js';

export function createAdminRoutes(deps) {
  const router = Router();
  router.use(createPublishRoutes(deps));
  router.use(createUsersRoutes(deps));
  return router;
}
