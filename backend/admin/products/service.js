const SKU_PATTERN = /^[\p{L}0-9._-]{1,40}$/u;
const PRICE_MESSAGE = 'Price must be a number from 0 to 1000000 with at most two decimal places';

function fail(message, code, field) {
  const error = new Error(message);
  error.code = code;
  error.field = field;
  throw error;
}

function readSku(value) {
  if (typeof value !== 'string' || !value.trim()) fail('SKU is required', 'FIELD', 'sku');
  const sku = value.trim();
  if (!SKU_PATTERN.test(sku)) {
    fail('SKU must be 1-40 characters and use only letters, digits, hyphens, underscores, and dots', 'FIELD', 'sku');
  }
  return sku;
}

function readText(value, field, label, max) {
  if (typeof value !== 'string' || !value.trim()) fail(`${label} is required`, 'FIELD', field);
  const text = value.trim();
  if (text.length > max) fail(`${label} must be ${max} characters or fewer`, 'FIELD', field);
  return text;
}

export function eurosToCents(value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  const match = String(value).match(/^(\d+)(?:\.(\d+))?$/);
  if (!match) return null;
  const fraction = match[2] || '';
  if (fraction.length > 2) return null;
  const cents = Number(match[1]) * 100 + Number((fraction + '00').slice(0, 2));
  if (!Number.isSafeInteger(cents) || cents < 0 || cents > 100_000_000) return null;
  return cents;
}

export function centsToEur(cents) {
  const euros = Math.trunc(cents / 100);
  const rest = cents % 100;
  if (rest === 0) return euros;
  return Number(`${euros}.${String(rest).padStart(2, '0')}`);
}

function readPrice(value) {
  const cents = eurosToCents(value);
  if (cents === null) fail(PRICE_MESSAGE, 'FIELD', 'priceEur');
  return cents;
}

function readDepth(value) {
  if (!Number.isInteger(value) || value < 0 || value > 5000) {
    fail('Depth must be a whole number from 0 to 5000', 'FIELD', 'useZoneDepthMm');
  }
  return value;
}

function readModelId(value) {
  if (value === null || value === '') return null;
  if (typeof value !== 'string' || !value.trim()) {
    fail('Model not found in this project', 'MODEL', 'modelId');
  }
  return value.trim();
}

function readTypeId(value) {
  if (typeof value !== 'string' || !value.trim()) fail('Type is required', 'FIELD', 'typeId');
  return value.trim();
}

function viewModel(card) {
  if (!card?.id) return null;
  return {
    id: card.id,
    name: card.name,
    sizeMm: card.sizeMm,
    bytes: card.bytes,
    uploadedBy: card.uploadedBy,
    createdAt: card.createdAt,
  };
}

function modelNameFor(sku, attempt) {
  if (attempt === 1) return sku;
  return `${sku} ${attempt}`;
}

export function createProductsService({
  products,
  readModel,
  readType,
  createModel,
  replaceModelFile,
  removeModel,
}) {
  async function ensureModel(projectId, modelId) {
    if (modelId == null) return null;
    const card = await readModel(projectId, modelId);
    if (!card?.id) fail('Model not found in this project', 'MODEL', 'modelId');
    return modelId;
  }

  async function ensureType(projectId, typeId) {
    const card = await readType(projectId, typeId);
    if (!card?.id) fail('Type not found in this project', 'TYPE', 'typeId');
    return typeId;
  }

  async function present(product) {
    let model = null;
    if (product.modelId) {
      model = viewModel(await readModel(product.projectId, product.modelId));
    }
    let type = null;
    if (product.typeId) {
      const card = await readType(product.projectId, product.typeId);
      if (card?.id) type = { id: card.id, name: card.name };
    }
    return {
      id: product.id,
      projectId: product.projectId,
      sku: product.sku,
      name: product.name,
      typeId: product.typeId || null,
      type,
      priceEur: centsToEur(product.priceCents),
      modelId: product.modelId || null,
      useZoneDepthMm: product.useZoneDepthMm,
      model,
      createdBy: product.createdBy,
      createdAt: product.createdAt,
      updatedAt: product.updatedAt,
    };
  }

  function readPatch(body) {
    const patch = {};
    if (Object.hasOwn(body, 'sku')) patch.sku = readSku(body.sku);
    if (Object.hasOwn(body, 'name')) patch.name = readText(body.name, 'name', 'Name', 120);
    if (Object.hasOwn(body, 'typeId')) patch.typeId = readTypeId(body.typeId);
    if (Object.hasOwn(body, 'priceEur')) patch.priceCents = readPrice(body.priceEur);
    if (Object.hasOwn(body, 'useZoneDepthMm')) patch.useZoneDepthMm = readDepth(body.useZoneDepthMm);
    if (Object.hasOwn(body, 'modelId')) patch.modelId = readModelId(body.modelId);
    return patch;
  }

  async function save(projectId, id, patch) {
    try {
      const updated = id
        ? await products.update(projectId, id, patch)
        : await products.create({ projectId, ...patch });
      if (!updated) fail('Product not found', 'NOT_FOUND');
      return present(updated);
    } catch (err) {
      if (err.code === 'PRODUCT_TAKEN') fail('This SKU is already used in this project', 'TAKEN', 'sku');
      throw err;
    }
  }

  async function createNamed(projectId, sku, buffer, originalFileName, uploadedBy) {
    for (let attempt = 1; attempt <= 100; attempt += 1) {
      try {
        return await createModel({
          projectId,
          name: modelNameFor(sku, attempt),
          buffer,
          originalFileName,
          uploadedBy,
        });
      } catch (err) {
        if (err.code !== 'TAKEN' || attempt === 100) throw err;
      }
    }
    return null;
  }

  return {
    async list(projectId) {
      const cards = await products.list(projectId);
      return Promise.all(cards.map(present));
    },

    async create({ projectId, body, createdBy }) {
      const patch = readPatch({
        sku: body.sku,
        name: body.name,
        typeId: body.typeId,
        priceEur: body.priceEur,
        ...(body.useZoneDepthMm !== undefined ? { useZoneDepthMm: body.useZoneDepthMm } : {}),
        ...(body.modelId !== undefined ? { modelId: body.modelId } : {}),
      });
      if (patch.useZoneDepthMm === undefined) patch.useZoneDepthMm = 0;
      if (patch.modelId === undefined) patch.modelId = null;
      patch.modelId = await ensureModel(projectId, patch.modelId);
      patch.typeId = await ensureType(projectId, patch.typeId);
      patch.createdBy = createdBy;
      const clash = await products.findBySku(projectId, patch.sku);
      if (clash) fail('This SKU is already used in this project', 'TAKEN', 'sku');
      return save(projectId, null, patch);
    },

    async update({ projectId, productId, body }) {
      const current = await products.get(projectId, productId);
      if (!current) fail('Product not found', 'NOT_FOUND');
      const patch = readPatch(body || {});
      if (Object.hasOwn(patch, 'modelId')) patch.modelId = await ensureModel(projectId, patch.modelId);
      if (Object.hasOwn(patch, 'typeId')) patch.typeId = await ensureType(projectId, patch.typeId);
      if (patch.sku !== undefined) {
        const clash = await products.findBySku(projectId, patch.sku);
        if (clash && clash.id !== current.id) fail('This SKU is already used in this project', 'TAKEN', 'sku');
      }
      if (Object.keys(patch).length === 0) return present(current);
      return save(projectId, productId, patch);
    },

    async remove({ projectId, productId }) {
      const removed = await products.remove(projectId, productId);
      if (!removed) fail('Product not found', 'NOT_FOUND');
    },

    async uploadModel({ projectId, productId, buffer, originalFileName, uploadedBy }) {
      const current = await products.get(projectId, productId);
      if (!current) fail('Product not found', 'NOT_FOUND');
      if (!current.modelId) {
        const created = await createNamed(projectId, current.sku, buffer, originalFileName, uploadedBy);
        return save(projectId, productId, { modelId: created.id });
      }
      const users = await products.listByModel(projectId, current.modelId);
      const shared = users.some((item) => item.id !== current.id);
      if (!shared) {
        await replaceModelFile({
          projectId,
          modelId: current.modelId,
          buffer,
          originalFileName,
        });
        return present(await products.get(projectId, productId));
      }
      const created = await createNamed(projectId, current.sku, buffer, originalFileName, uploadedBy);
      return save(projectId, productId, { modelId: created.id });
    },

    async detachModel({ projectId, productId }) {
      const current = await products.get(projectId, productId);
      if (!current) fail('Product not found', 'NOT_FOUND');
      if (!current.modelId) return;
      const modelId = current.modelId;
      await save(projectId, productId, { modelId: null });
      const users = await products.listByModel(projectId, modelId);
      if (users.length) return;
      try {
        await removeModel({ projectId, modelId });
      } catch (err) {
        if (err.code === 'NOT_FOUND') return;
        await products.update(projectId, productId, { modelId });
        throw err;
      }
    },

    countByProject(projectId) {
      return products.countByProject(projectId);
    },

    removeProject(projectId) {
      return products.removeProject(projectId);
    },
  };
}
