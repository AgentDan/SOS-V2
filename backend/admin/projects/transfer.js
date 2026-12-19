const FORMAT = 'sos-project';
const VERSION = 1;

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

export async function wipeProject({ projectId, projects, products, models, types, dialogue, users }) {
  if (products?.removeProject) await products.removeProject(projectId);
  if (models?.removeProject) await models.removeProject(projectId);
  if (types?.removeProject) await types.removeProject(projectId);
  if (dialogue?.removeProject) await dialogue.removeProject(projectId);
  if (users?.clearProject) await users.clearProject(projectId);
  await projects.remove(projectId);
}

export async function exportProjectBundle({
  project,
  products,
  types,
  models,
  dialogue,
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

  const exportedModels = [];
  for (const card of modelCards) {
    const buffer = await models.readFile(project.id, card.id);
    exportedModels.push({
      id: card.id,
      name: card.name,
      originalFileName: card.originalFileName || `${card.name}.glb`,
      fileBase64: Buffer.from(buffer).toString('base64'),
    });
  }

  return {
    format: FORMAT,
    version: VERSION,
    exportedAt: new Date().toISOString(),
    project: { name: project.name },
    types: typeList.map((type) => ({ id: type.id, name: type.name })),
    models: exportedModels,
    products: productList.map((product) => ({
      sku: product.sku,
      name: product.name,
      typeId: product.typeId || null,
      priceEur: product.priceEur,
      modelId: product.modelId || null,
      useZoneDepthMm: product.useZoneDepthMm ?? 0,
    })),
    questions: questions.map((question) => ({
      id: question.id,
      text: question.text,
      hint: question.hint,
      why: question.why,
      phase: question.phase,
      importance: question.importance,
      answerForm: question.answerForm,
      freeText: question.freeText,
      helpButton: question.helpButton,
      answers: question.answers,
      rejectNext: question.rejectNext,
    })),
  };
}

export function readImportBundle(body) {
  const source = body && typeof body === 'object' ? body : null;
  if (!source) fail('This is not a project file', 'BAD_FILE');
  if (source.format !== FORMAT) fail('This is not a project file', 'BAD_FILE');
  if (source.version !== VERSION) fail('This project file version is not supported', 'BAD_FILE');
  return {
    name: source.project?.name,
    types: asArray(source.types, 'Types'),
    models: asArray(source.models, 'Models'),
    products: asArray(source.products, 'Products'),
    questions: asArray(source.questions, 'Questions'),
  };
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
}) {
  const data = readImportBundle(bundle);
  if (data.models.length && models?.storageReady && !models.storageReady()) {
    fail('Storage is not configured', 'STORAGE_OFF', 503);
  }

  const name = await uniqueProjectName(projects, data.name);
  const created = await projects.create({ name, createdBy });

  try {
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

    for (const product of data.products) {
      const typeId = product?.typeId ? typeIds.get(product.typeId) : null;
      if (!typeId) fail('A product in this file has no matching type', 'BAD_FILE');
      const modelId = product?.modelId ? modelIds.get(product.modelId) || null : null;
      if (product?.modelId && !modelId) fail('A product in this file has no matching model', 'BAD_FILE');
      await products.create({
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
      });
    }

    for (const question of data.questions) {
      await dialogue.create({
        projectId: created.id,
        id: question?.id,
        text: question?.text,
        phase: question?.phase,
      });
    }
    for (const question of data.questions) {
      await dialogue.save({
        projectId: created.id,
        questionId: question.id,
        body: question,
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
    });
    if (err.code === 'FIELD' || err.code === 'TAKEN' || err.code === 'NAME' || err.code === 'MODEL' || err.code === 'TYPE') {
      fail(err.message || 'This project file could not be loaded', 'BAD_FILE');
    }
    throw err;
  }
}
