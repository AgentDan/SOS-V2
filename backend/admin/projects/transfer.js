import { createHash } from 'node:crypto';
import { asTexts } from '../../i18n/texts.js';

const FORMAT = 'sos-project';
const VERSION = 3;

function fail(message, code, status = 400) {
  const error = new Error(message);
  error.code = code;
  error.status = status;
  throw error;
}

function asArray(value, label) {
  if (value == null) return [];
  if (!Array.isArray(value)) fail(`${label} must be a list`, 'BAD_FILE');
  return value;
}

function sha256(buffer) {
  return createHash('sha256').update(buffer).digest('hex');
}

function decodeFile(value) {
  if (typeof value !== 'string' || !value.trim()) fail('Model file is missing', 'BAD_FILE');
  try {
    const buffer = Buffer.from(value, 'base64');
    if (!buffer.length) fail('Model file is missing', 'BAD_FILE');
    return buffer;
  } catch {
    fail('Model file is not valid', 'BAD_FILE');
  }
  return Buffer.alloc(0);
}

function fileLabel(item, fallback) {
  if (typeof item?.name === 'string' && item.name.trim()) return item.name.trim();
  if (typeof item?.originalFileName === 'string' && item.originalFileName.trim()) {
    return item.originalFileName.trim();
  }
  return fallback;
}

function verifyChecksum(item, fallbackName) {
  const name = fileLabel(item, fallbackName);
  if (typeof item?.sha256 !== 'string' || !item.sha256.trim()) {
    fail(`Project file is damaged: ${name} has no checksum`, 'BAD_FILE');
  }
  const buffer = decodeFile(item?.fileBase64);
  if (sha256(buffer) !== item.sha256.trim()) {
    fail(`Project file is damaged: ${name} does not match its checksum`, 'BAD_FILE');
  }
  return buffer;
}

function hasModelAnswer(questions) {
  return questions.some((question) => (
    Array.isArray(question?.answers)
    && question.answers.some((answer) => answer?.does === 'model')
  ));
}

function exportAnswers(answers, productsById) {
  if (!Array.isArray(answers)) return answers;
  return answers.map((answer) => {
    if (!answer || typeof answer !== 'object') return answer;
    const next = {
      ...answer,
      label: asTexts(answer.label),
      synonyms: asTexts(answer.synonyms),
    };
    if (answer.does !== 'model') return next;
    const product = productsById.get(answer.productId);
    next.productSku = product?.sku || '';
    delete next.productId;
    return next;
  });
}

function remapAnswers(answers, skuToId) {
  if (!Array.isArray(answers)) return answers;
  return answers.map((answer) => {
    if (!answer || typeof answer !== 'object' || answer.does !== 'model') return answer;
    const sku = typeof answer.productSku === 'string' ? answer.productSku.trim() : '';
    const productId = sku ? skuToId.get(sku) : '';
    const next = { ...answer };
    delete next.productSku;
    if (!productId) {
      next.does = 'need';
      next.productId = '';
      return next;
    }
    next.productId = productId;
    return next;
  });
}

export function exportFileName(name) {
  const base = String(name || 'project')
    .trim()
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, '')
    .replace(/\s+/g, '-')
    .slice(0, 60);
  return `${base || 'project'}.json`;
}

async function uniqueProjectName(projects, wanted) {
  const raw = typeof wanted === 'string' ? wanted.trim() : '';
  const base = (raw || 'Imported project').slice(0, 80);
  if (!(await projects.findByName(base))) return base;
  for (let n = 2; n < 1000; n += 1) {
    const suffix = ` ${n}`;
    const next = `${base.slice(0, Math.max(1, 80 - suffix.length))}${suffix}`;
    if (!(await projects.findByName(next))) return next;
  }
  fail('Could not choose a free project name', 'NAME', 409);
  return base;
}

async function exportEnvironment(projectId, environment) {
  if (!environment?.get || !environment?.readFile) return null;
  const current = await environment.get(projectId);
  if (!current) return null;
  try {
    const buffer = await environment.readFile(projectId);
    const bytes = Buffer.from(buffer);
    return {
      originalFileName: current.originalFileName,
      fileBase64: bytes.toString('base64'),
      sha256: sha256(bytes),
      lighting: current.lighting,
      surroundings: current.surroundings,
    };
  } catch (err) {
    if (err.code === 'STORAGE_OFF') return null;
    throw err;
  }
}

export async function wipeProject({
  projectId,
  projects,
  products,
  models,
  types,
  dialogue,
  users,
  environment,
}) {
  if (products?.removeProject) await products.removeProject(projectId);
  if (models?.removeProject) await models.removeProject(projectId);
  if (types?.removeProject) await types.removeProject(projectId);
  if (dialogue?.removeProject) await dialogue.removeProject(projectId);
  if (users?.clearProject) await users.clearProject(projectId);
  if (environment?.removeProject) await environment.removeProject(projectId);
  await projects.remove(projectId);
}

export async function exportProjectBundle({
  project,
  products,
  types,
  models,
  dialogue,
  environment,
}) {
  const [typeList, productList, questions, modelCards] = await Promise.all([
    types?.list ? types.list(project.id) : [],
    products?.list ? products.list(project.id) : [],
    dialogue?.list ? dialogue.list(project.id) : [],
    models?.listRecords ? models.listRecords(project.id) : [],
  ]);

  if (modelCards.length && models?.storageReady && !models.storageReady()) {
    fail('Storage is not configured', 'STORAGE_OFF', 503);
  }

  const productsById = new Map(productList.map((product) => [product.id, product]));
  const exportedModels = [];
  for (const card of modelCards) {
    const buffer = Buffer.from(await models.readFile(project.id, card.id));
    exportedModels.push({
      id: card.id,
      name: card.name,
      originalFileName: card.originalFileName || `${card.name}.glb`,
      fileBase64: buffer.toString('base64'),
      sha256: sha256(buffer),
    });
  }

  const exportedEnvironment = await exportEnvironment(project.id, environment);

  return {
    format: FORMAT,
    version: VERSION,
    exportedAt: new Date().toISOString(),
    project: { name: project.name },
    types: typeList.map((type) => ({ id: type.id, name: type.name })),
    models: exportedModels,
    products: productList.map((product) => ({
      sku: product.sku,
      name: asTexts(product.name),
      typeId: product.typeId || null,
      priceEur: product.priceEur,
      modelId: product.modelId || null,
      useZoneDepthMm: product.useZoneDepthMm ?? 0,
    })),
    questions: questions.map((question) => ({
      id: question.id,
      text: asTexts(question.text),
      hint: asTexts(question.hint),
      why: asTexts(question.why),
      phase: question.phase,
      importance: question.importance,
      answerForm: question.answerForm,
      freeText: question.freeText,
      helpButton: question.helpButton,
      answers: exportAnswers(question.answers, productsById),
      rejectNext: question.rejectNext,
    })),
    environment: exportedEnvironment,
    counts: {
      types: typeList.length,
      models: exportedModels.length,
      products: productList.length,
      questions: questions.length,
    },
  };
}

export function readImportBundle(body) {
  const source = body && typeof body === 'object' ? body : null;
  if (!source) fail('This is not a project file', 'BAD_FILE');
  if (source.format !== FORMAT) fail('This is not a project file', 'BAD_FILE');
  if (source.version !== 1 && source.version !== 2 && source.version !== 3) {
    fail('This project file version is not supported', 'BAD_FILE');
  }
  const data = {
    version: source.version,
    name: source.project?.name,
    types: asArray(source.types, 'Types'),
    models: asArray(source.models, 'Models'),
    products: asArray(source.products, 'Products'),
    questions: asArray(source.questions, 'Questions'),
    environment: null,
    counts: null,
  };
  if (source.version === 2 || source.version === 3) {
    data.environment = source.environment === undefined ? null : source.environment;
    data.counts = source.counts;
  }
  return data;
}

function verifyImportBundle(data) {
  if (data.version === 1) {
    if (hasModelAnswer(data.questions)) {
      fail(
        'This file was made by an older version and has a Set a model answer. Export the project again.',
        'BAD_FILE',
      );
    }
    return data;
  }

  const counts = data.counts;
  if (
    !counts
    || typeof counts !== 'object'
    || counts.types !== data.types.length
    || counts.models !== data.models.length
    || counts.products !== data.products.length
    || counts.questions !== data.questions.length
  ) {
    fail('Project file is damaged: some items are missing', 'BAD_FILE');
  }

  for (const model of data.models) {
    verifyChecksum(model, 'model');
  }
  if (data.environment != null) {
    if (typeof data.environment !== 'object') fail('Project file is damaged: environment has no checksum', 'BAD_FILE');
    verifyChecksum(data.environment, 'environment');
  }
  return data;
}

export async function importProjectBundle({
  bundle,
  createdBy,
  projects,
  products,
  types,
  models,
  dialogue,
  users,
  environment,
}) {
  const data = verifyImportBundle(readImportBundle(bundle));
  if (data.models.length && models?.storageReady && !models.storageReady()) {
    fail('Storage is not configured', 'STORAGE_OFF', 503);
  }

  const name = await uniqueProjectName(projects, data.name);
  const created = await projects.create({ name, createdBy });

  try {
    if (data.environment != null) {
      await environment.replace({
        projectId: created.id,
        buffer: decodeFile(data.environment.fileBase64),
        originalFileName: data.environment.originalFileName,
        uploadedBy: createdBy,
      });
      await environment.updateSettings(created.id, {
        lighting: data.environment.lighting,
        surroundings: data.environment.surroundings,
      });
    }

    const typeIds = new Map();
    for (const type of data.types) {
      const saved = await types.create({
        projectId: created.id,
        name: type?.name,
        createdBy,
      });
      if (type?.id) typeIds.set(type.id, saved.id);
    }

    const modelIds = new Map();
    for (const model of data.models) {
      const saved = await models.create({
        projectId: created.id,
        name: model?.name,
        buffer: decodeFile(model?.fileBase64),
        originalFileName: model?.originalFileName,
        uploadedBy: createdBy,
      });
      if (model?.id) modelIds.set(model.id, saved.id);
    }

    const skuToId = new Map();
    for (const product of data.products) {
      const typeId = product?.typeId ? typeIds.get(product.typeId) : null;
      if (!typeId) fail('A product in this file has no matching type', 'BAD_FILE');
      const modelId = product?.modelId ? modelIds.get(product.modelId) || null : null;
      if (product?.modelId && !modelId) fail('A product in this file has no matching model', 'BAD_FILE');
      const saved = await products.create({
        projectId: created.id,
        createdBy,
        body: {
          sku: product.sku,
          name: product.name,
          typeId,
          priceEur: product.priceEur,
          useZoneDepthMm: product.useZoneDepthMm ?? 0,
          modelId,
        },
        lenient: true,
      });
      if (saved?.sku) skuToId.set(saved.sku, saved.id);
    }

    for (const question of data.questions) {
      await dialogue.create({
        projectId: created.id,
        id: question?.id,
        text: question?.text,
        phase: question?.phase,
        lenient: true,
      });
    }
    for (const question of data.questions) {
      const body = data.version === 2 || data.version === 3
        ? { ...question, answers: remapAnswers(question?.answers, skuToId) }
        : question;
      await dialogue.save({
        projectId: created.id,
        questionId: question.id,
        body,
        lenient: true,
      });
    }

    return created;
  } catch (err) {
    await wipeProject({
      projectId: created.id,
      projects,
      products,
      models,
      types,
      dialogue,
      users,
      environment,
    });
    if (err.code === 'FIELD' || err.code === 'TAKEN' || err.code === 'NAME' || err.code === 'MODEL' || err.code === 'TYPE') {
      fail(err.message || 'This project file could not be loaded', 'BAD_FILE');
    }
    throw err;
  }
}
