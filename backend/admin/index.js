import { Router } from 'express';
import { createUsersRoutes } from './users/index.js';
import { createPublishRoutes } from './publish/index.js';
import { createProjectsRoutes } from './projects/index.js';
import { createModelsRoutes } from './models/index.js';
import { createEnvironmentRoutes } from './environment/index.js';
import { createProductsRoutes } from './products/index.js';
import { createTypesRoutes } from './types/index.js';
import { createJournalRoutes } from './journal/index.js';
import { createDialogueRoutes } from './dialogue/index.js';
import { createAiRoutes } from './ai/index.js';
import { createTranslateRoutes } from './translate/index.js';
import { createTestClientsRoutes } from './test-clients/index.js';

export function createAdminRoutes(deps) {
  const router = Router();
  router.use(createPublishRoutes(deps));
  router.use(createProjectsRoutes(deps));
  router.use(createModelsRoutes(deps));
  router.use(createEnvironmentRoutes(deps));
  router.use(createProductsRoutes(deps));
  router.use(createTypesRoutes(deps));
  router.use(createJournalRoutes(deps));
  router.use(createDialogueRoutes(deps));
  router.use(createTestClientsRoutes(deps));
  router.use(createUsersRoutes(deps));
  router.use(createAiRoutes(deps));
  router.use(createTranslateRoutes(deps));
  return router;
}
