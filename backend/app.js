import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MongoClient } from 'mongodb';
import { config } from './config/index.js';
import { createUsersStore } from './auth/users-store.js';
import { createProjectsStore } from './admin/projects/store.js';
import { createModelsService, createModelsStore } from './admin/models/index.js';
import { readGlbSize } from './admin/models/glb.js';
import { createEnvironmentService, createEnvironmentStore } from './admin/environment/index.js';
import { createProductsService, createProductsStore, migrateProductTypes } from './admin/products/index.js';
import { createTypesService, createTypesStore } from './admin/types/index.js';
import { createJournalService, createJournalStore } from './admin/journal/index.js';
import { createDialogueService, createDialogueStore } from './admin/dialogue/index.js';
import { createAiService, createAiStore } from './admin/ai/index.js';
import { createTranslateService } from './admin/translate/index.js';
import { createOpenAiClient } from './ai/openai.js';
import { createStorage } from './storage/index.js';
import { createSessionStore } from './auth/sessions.js';
import { createLoginGuard } from './auth/login-guard.js';
import { createAuthMiddleware } from './auth/middleware.js';
import { bootstrapFirstDev } from './auth/bootstrap.js';
import { createAuthRoutes } from './api/auth-routes.js';
import { createClientEnvironmentRoutes } from './api/environment-routes.js';
import { createClientSceneRoutes } from './api/scene-routes.js';
import { createAdminRoutes } from './admin/index.js';
import { createProfilesStore } from './dialog/store.js';
import { createQuestionsReader } from './dialog/questions.js';
import { createDialogService } from './dialog/service.js';
import { createDialogRoutes } from './dialog/routes.js';
import { createTurnsStore } from './pipeline/turns-store.js';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export async function createApp(options = {}) {
  const mongoUri = options.mongoUri ?? process.env.MONGODB_URI;
  if (!mongoUri) {
    const error = new Error('SOS: задайте MONGODB_URI, чтобы хранить пользователей.');
    error.code = 'MONGO_URI_MISSING';
    throw error;
  }

  const authConfig = {
    ...config.auth,
    ...(options.auth || {}),
    sessionDir: options.sessionDir || options.auth?.sessionDir || config.auth.sessionDir,
  };

  const mongoClient = options.mongoClient || new MongoClient(mongoUri, {
    serverSelectionTimeoutMS: 5000,
  });
  if (!options.mongoClient) {
    try {
      await mongoClient.connect();
    } catch {
      await mongoClient.close().catch(() => {});
      const error = new Error('SOS: не удалось подключиться к MongoDB. Проверьте MONGODB_URI.');
      error.code = 'MONGO_UNAVAILABLE';
      throw error;
    }
  }

  const db = options.mongoDbName ? mongoClient.db(options.mongoDbName) : mongoClient.db();
  const users = createUsersStore(db.collection('users'));
  const projects = createProjectsStore(db.collection('projects'));
  const storage = options.storage || createStorage(process.env);
  const modelCards = createModelsStore(db.collection('models'));
  const environmentCards = createEnvironmentStore(db.collection('environments'));
  const productCards = createProductsStore(db.collection('products'));
  const typeCards = createTypesStore(db.collection('types'));
  const journalCards = createJournalStore(db.collection('journal_conversations'));
  const dialogueCards = createDialogueStore(db.collection('dialogue_questions'));
  const clientProfiles = createProfilesStore(db.collection('client_profiles'));
  const dialogQuestions = createQuestionsReader(db.collection('dialogue_questions'));
  const turnTraces = createTurnsStore(db.collection('turn_traces'));
  const findProduct = (projectId, productId) => productCards.get(projectId, productId);
  const journal = createJournalService({ journal: journalCards, now: options.now });
  const dialog = createDialogService({
    profiles: clientProfiles,
    questions: dialogQuestions,
    findProduct,
    turns: turnTraces,
    journal,
  });
  await migrateProductTypes({
    products: productCards,
    findTypeByName: (projectId, name) => typeCards.findByName(projectId, name),
    createType: (input) => typeCards.create(input),
    log: options.log || console.log,
  });
  const models = createModelsService({
    models: modelCards,
    storage,
    findProductsByModel: (projectId, modelId) => productCards.listByModel(projectId, modelId),
  });
  const environment = createEnvironmentService({
    environments: environmentCards,
    storage,
    defaultFile: path.join(projectRoot, 'backend/assets/default-environment.glb'),
    readGlbSize,
    log: options.log || console.log,
  });
  try {
    await environment.attachDefaultToAll(await projects.list());
  } catch (err) {
    (options.log || console.log)(err?.message ? `Environment: ${err.message}` : 'Environment: migration failed');
  }
  const products = createProductsService({
    products: productCards,
    readModel: async (projectId, modelId) => {
      const card = await modelCards.get(projectId, modelId);
      if (!card) return null;
      return {
        id: card.id,
        name: card.name,
        sizeMm: card.sizeMm,
        bytes: card.bytes,
        uploadedBy: card.uploadedBy,
        createdAt: card.createdAt,
      };
    },
    readType: async (projectId, typeId) => {
      const card = await typeCards.get(projectId, typeId);
      if (!card) return null;
      return { id: card.id, name: card.name };
    },
    createModel: (input) => models.create(input),
    replaceModelFile: (input) => models.replaceFile(input),
    removeModel: (input) => models.remove(input),
  });
  const types = createTypesService({
    types: typeCards,
    findProductsByType: (projectId, typeId) => productCards.listByType(projectId, typeId),
    countProductsByType: (projectId, typeId) => productCards.countByType(projectId, typeId),
  });
  const dialogue = createDialogueService({ questions: dialogueCards, findProduct });
  const openai = Object.prototype.hasOwnProperty.call(options, 'openai')
    ? options.openai
    : createOpenAiClient();
  const aiSettings = createAiStore(db.collection('settings'));
  const ai = createAiService({
    settings: aiSettings,
    openai,
  });
  const translate = createTranslateService({
    settings: aiSettings,
    openai,
  });
  const sessions = createSessionStore(authConfig.sessionDir, {
    ttlMs: authConfig.sessionTtlHours * 3600 * 1000,
    now: options.now,
  });
  const guard = createLoginGuard({
    maxFailures: authConfig.maxFailures,
    lockMinutes: authConfig.lockMinutes,
    now: options.now,
  });
  const { requireLogin, requireRole, requirePermission } = createAuthMiddleware({
    sessions,
    users,
    authConfig,
  });

  await bootstrapFirstDev({
    users,
    login: options.devLogin !== undefined ? options.devLogin : process.env.DEV_LOGIN,
    password: options.devPassword !== undefined ? options.devPassword : process.env.DEV_PASSWORD,
    authConfig,
    log: options.log || console.log,
  });

  if (options.clearDevPassword !== false && process.env.DEV_PASSWORD) {
    process.env.DEV_PASSWORD = '';
  }

  const app = express();
  const healthPath = options.healthPath || process.env.HEALTH_PATH || '/api/health';
  const clientDist = path.resolve(projectRoot, process.env.CLIENT_DIST || 'client/dist');
  const indexFile = path.join(clientDist, 'index.html');
  const adminDist = path.resolve(projectRoot, process.env.ADMIN_DIST || 'admin/dist');
  const adminIndex = path.join(adminDist, 'index.html');

  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  const jsonParser = express.json({ limit: authConfig.jsonLimit });
  const dialogueQuestionPut = /^\/api\/admin\/projects\/[^/]+\/dialogue\/questions\/[^/]+\/?$/;
  app.use((req, res, next) => {
    if (req.method === 'POST' && req.path === '/api/admin/projects/import') return next();
    if (req.method === 'PUT' && dialogueQuestionPut.test(req.path)) return next();
    return jsonParser(req, res, next);
  });

  app.get(healthPath, (_req, res) => {
    res.json({ ok: true });
  });

  app.use((req, res, next) => {
    if (!req.path.startsWith('/api/') && req.path !== '/api') return next();
    if (req.method === 'GET' && req.path === healthPath) return next();
    if (req.method === 'POST' && req.path === '/api/auth/login') return next();
    return requireLogin(req, res, next);
  });

  app.use(
    '/api/auth',
    createAuthRoutes({
      users,
      sessions,
      guard,
      authConfig,
      requireLogin,
    }),
  );

  app.use(
    '/api/admin',
    createAdminRoutes({
      users,
      projects,
      models,
      products,
      types,
      journal,
      turns: turnTraces,
      environment,
      dialogue,
      ai,
      translate,
      sessions,
      authConfig,
      requireRole,
      requirePermission,
      profiles: clientProfiles,
      questions: dialogQuestions,
      dialog,
    }),
  );

  app.use('/api/dialog', requireRole('client'), createDialogRoutes({ service: dialog }));
  app.use('/api/environment', requireRole('client'), createClientEnvironmentRoutes({ environment }));
  app.use('/api/scene', requireRole('client'), createClientSceneRoutes({
    findProduct: (projectId, productId) => productCards.get(projectId, productId),
    readModelFile: (projectId, modelId) => models.readFile(projectId, modelId),
  }));

  app.use((req, res, next) => {
    if (req.path.startsWith('/api/') || req.path === '/api') {
      res.status(404).json({ error: 'Не найдено' });
      return;
    }
    next();
  });

  if (options.serveStatic !== false) {
    app.get('/admin', (req, res, next) => {
      if (req.path !== '/admin') return next();
      res.redirect(302, '/admin/');
    });
    app.use('/admin', express.static(adminDist, { index: 'index.html' }));
    app.use((req, res, next) => {
      if (req.method !== 'GET' && req.method !== 'HEAD') return next();
      if (req.path !== '/admin' && !req.path.startsWith('/admin/')) return next();
      if (path.extname(req.path)) return next();
      if (!fs.existsSync(adminIndex)) return next();
      res.sendFile(adminIndex);
    });

    app.use(express.static(clientDist, { index: 'index.html' }));
    app.use((req, res, next) => {
      if (req.method !== 'GET' && req.method !== 'HEAD') return next();
      if (req.path === healthPath || req.path.startsWith('/api/')) return next();
      if (req.path === '/admin' || req.path.startsWith('/admin/')) return next();
      if (path.extname(req.path)) return next();
      if (!fs.existsSync(indexFile)) return next();
      res.sendFile(indexFile);
    });
  }

  app.use((err, _req, res, _next) => {
    if (err?.type === 'entity.too.large') {
      res.status(413).json({ error: 'Request body is too large' });
      return;
    }
    if (err?.type === 'entity.parse.failed' || err instanceof SyntaxError) {
      res.status(400).json({ error: 'Некорректный JSON' });
      return;
    }
    console.error(err?.message || 'error');
    res.status(500).json({ error: 'Внутренняя ошибка' });
  });

  app.locals.auth = { users, sessions, guard, authConfig };
  app.locals.closeMongo = async () => {
    if (!options.mongoClient) await mongoClient.close();
  };
  return app;
}
