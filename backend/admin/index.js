import { Router } from 'express';
import { createUsersRoutes } from './users/index.js';
import { createPublishRoutes } from './publish/index.js';
import { createProjectsRoutes } from './projects/index.js';

export function createAdminRoutes(deps) {
  const router = Router();
  router.use(createPublishRoutes(deps));
  router.use(createProjectsRoutes(deps));
  router.use(createUsersRoutes(deps));
  return router;
}
