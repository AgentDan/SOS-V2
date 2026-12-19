import { createHash } from 'node:crypto';
import { readGlbSize } from './glb.js';
import { publicModel } from './store.js';

function fail(message, code) {
  const error = new Error(message);
  error.code = code;
  throw error;
}

function cleanName(name) {
  if (typeof name !== 'string' || !name.trim()) fail('Model name is required', 'NAME');
  const value = name.trim();
  if (value.length > 80) fail('Model name must be 80 characters or fewer', 'NAME');
  return value;
}

function sha256(buffer) {
  return createHash('sha256').update(buffer).digest('hex');
}

function keyFor(hash) {
  return `models/${hash}.glb`;
}

export function usedByMessage(items) {
  const skus = items
    .map((item) => item.sku)
    .sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase()));
  const shown = skus.slice(0, 5);
  const rest = skus.length - shown.length;
  const list = rest > 0 ? `${shown.join(', ')} and ${rest} more` : shown.join(', ');
  return `This model is used by ${skus.length} product(s): ${list}`;
}

export function createModelsService({ models, storage, findProductsByModel }) {
  function ensureStorage() {
    if (!storage.isConfigured()) fail('Storage is not configured', 'STORAGE_OFF');
  }

  async function forget(hash) {
    if (!hash || !storage.isConfigured()) return;
    if ((await models.countByHash(hash)) > 0) return;
    try {
      await storage.remove(keyFor(hash));
    } catch {
      console.error('Could not remove an unused model file');
    }
  }

  async function safePut(key, buffer) {
    try {
      await storage.put(key, buffer, 'model/gltf-binary');
    } catch {
      fail('Could not store the model', 'STORE_FAILED');
    }
  }

  return {
    async list(projectId) {
      ensureStorage();
      const cards = await models.list(projectId);
      return cards.map(publicModel);
    },

    async create({ projectId, name, buffer, originalFileName, uploadedBy }) {
      ensureStorage();
      const modelName = cleanName(name);
      const sizeMm = readGlbSize(buffer);
      const fileHash = sha256(buffer);
      if (await models.findByName(projectId, modelName)) fail('This model name is already taken', 'TAKEN');
      const key = keyFor(fileHash);
      let uploaded = false;
      if ((await models.countByHash(fileHash)) === 0) {
        await safePut(key, buffer);
        uploaded = true;
      }
      try {
        const created = await models.create({
          projectId,
          name: modelName,
          fileHash,
          bytes: buffer.length,
          sizeMm,
          originalFileName: originalFileName || `${modelName}.glb`,
          uploadedBy,
        });
        return publicModel(created);
      } catch (err) {
        if (uploaded) await forget(fileHash);
        if (err.code === 'MODEL_TAKEN') fail('This model name is already taken', 'TAKEN');
        throw err;
      }
    },

    async replaceFile({ projectId, modelId, buffer, originalFileName }) {
      ensureStorage();
      const current = await models.get(projectId, modelId);
      if (!current) fail('Model not found', 'NOT_FOUND');
      const sizeMm = readGlbSize(buffer);
      const fileHash = sha256(buffer);
      const key = keyFor(fileHash);
      let uploaded = false;
      if (fileHash !== current.fileHash && (await models.countByHash(fileHash)) === 0) {
        await safePut(key, buffer);
        uploaded = true;
      }
      try {
        const updated = await models.update(projectId, modelId, {
          fileHash,
          bytes: buffer.length,
          sizeMm,
          originalFileName: originalFileName || current.originalFileName,
        });
        if (!updated) fail('Model not found', 'NOT_FOUND');
        if (fileHash !== current.fileHash) await forget(current.fileHash);
        return publicModel(updated);
      } catch (err) {
        if (uploaded) await forget(fileHash);
        throw err;
      }
    },

    async rename({ projectId, modelId, name }) {
      ensureStorage();
      const modelName = cleanName(name);
      const current = await models.get(projectId, modelId);
      if (!current) fail('Model not found', 'NOT_FOUND');
      const clash = await models.findByName(projectId, modelName);
      if (clash && clash.id !== current.id) fail('This model name is already taken', 'TAKEN');
      const updated = await models.update(projectId, modelId, { name: modelName });
      if (!updated) fail('Model not found', 'NOT_FOUND');
      return publicModel(updated);
    },

    async remove({ projectId, modelId }) {
      ensureStorage();
      const current = await models.get(projectId, modelId);
      if (!current) fail('Model not found', 'NOT_FOUND');
      const used = findProductsByModel ? await findProductsByModel(projectId, modelId) : [];
      if (used.length) fail(usedByMessage(used), 'IN_USE');
      const removed = await models.remove(projectId, modelId);
      if (!removed) fail('Model not found', 'NOT_FOUND');
      await forget(removed.fileHash);
    },

    countByProject(projectId) {
      return models.countByProject(projectId);
    },

    storageReady() {
      return storage.isConfigured();
    },

    listRecords(projectId) {
      return models.list(projectId);
    },

    async signedUrl(projectId, modelId) {
      ensureStorage();
      const current = await models.get(projectId, modelId);
      if (!current) fail('Model not found', 'NOT_FOUND');
      try {
        return await storage.signedGetUrl(keyFor(current.fileHash), 300);
      } catch {
        fail('Could not create a download link', 'LINK_FAILED');
      }
      return '';
    },

    async readFile(projectId, modelId) {
      ensureStorage();
      const current = await models.get(projectId, modelId);
      if (!current) fail('Model not found', 'NOT_FOUND');
      try {
        return await storage.get(keyFor(current.fileHash));
      } catch {
        fail('Could not load the model', 'LINK_FAILED');
      }
      return Buffer.alloc(0);
    },

    async removeProject(projectId) {
      const cards = await models.list(projectId);
      await models.removeProject(projectId);
      const hashes = new Set(cards.map((card) => card.fileHash));
      for (const hash of hashes) await forget(hash);
    },

    cloneProject(fromId, toId) {
      return models.cloneProject(fromId, toId);
    },
  };
}
