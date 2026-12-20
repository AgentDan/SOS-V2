import { createHash } from 'node:crypto';
import fs from 'node:fs/promises';
import {
  defaultLighting,
  defaultSurroundings,
  parseLighting,
  parseSurroundings,
} from './settings.js';
import { publicEnvironment } from './store.js';

const DEFAULT_FILE_NAME = 'default-environment.glb';

function fail(message, code) {
  const error = new Error(message);
  error.code = code;
  throw error;
}

function sha256(buffer) {
  return createHash('sha256').update(buffer).digest('hex');
}

function keyFor(hash) {
  return `environments/${hash}.glb`;
}

export function createEnvironmentService({
  environments,
  storage,
  defaultFile,
  readGlbSize,
  log = console.log,
}) {
  let warned = false;

  function warnOnce(message) {
    if (warned) return;
    warned = true;
    log(message);
  }

  function ensureStorage() {
    if (!storage.isConfigured()) fail('Storage is not configured', 'STORAGE_OFF');
  }

  async function forget(hash) {
    if (!hash || !storage.isConfigured()) return;
    if ((await environments.countByHash(hash)) > 0) return;
    try {
      await storage.remove(keyFor(hash));
    } catch {
      console.error('Could not remove an unused environment file');
    }
  }

  async function safePut(key, buffer) {
    try {
      await storage.put(key, buffer, 'model/gltf-binary');
    } catch {
      fail('Could not store the model', 'STORE_FAILED');
    }
  }

  async function readDefaultFile() {
    try {
      return await fs.readFile(defaultFile);
    } catch {
      return null;
    }
  }

  async function putDefaultBuffer(buffer) {
    const fileHash = sha256(buffer);
    if ((await environments.countByHash(fileHash)) === 0) {
      await safePut(keyFor(fileHash), buffer);
    }
    return {
      fileHash,
      bytes: buffer.length,
      sizeMm: readGlbSize(buffer),
    };
  }

  async function writeDefault(projectId, previousHash) {
    const buffer = await readDefaultFile();
    if (!buffer) {
      warnOnce('Environment: default model file is missing');
      return null;
    }
    const stored = await putDefaultBuffer(buffer);
    const saved = await environments.save({
      projectId,
      fileHash: stored.fileHash,
      bytes: stored.bytes,
      sizeMm: stored.sizeMm,
      originalFileName: DEFAULT_FILE_NAME,
      isDefault: true,
      uploadedBy: 'system',
      lighting: defaultLighting(),
      surroundings: defaultSurroundings(),
    });
    if (previousHash && previousHash !== stored.fileHash) await forget(previousHash);
    return publicEnvironment(saved);
  }

  return {
    async get(projectId) {
      return publicEnvironment(await environments.get(projectId));
    },

    async attachDefault(projectId) {
      const current = await environments.get(projectId);
      if (current) return publicEnvironment(current);
      if (!storage.isConfigured()) {
        warnOnce('Environment: storage is not configured');
        return null;
      }
      try {
        return await writeDefault(projectId, null);
      } catch (err) {
        warnOnce(err?.message ? `Environment: ${err.message}` : 'Environment: could not attach the default model');
        return null;
      }
    },

    async replace({ projectId, buffer, originalFileName, uploadedBy }) {
      ensureStorage();
      const sizeMm = readGlbSize(buffer);
      const fileHash = sha256(buffer);
      const current = await environments.get(projectId);
      let uploaded = false;
      if (!current || fileHash !== current.fileHash) {
        if ((await environments.countByHash(fileHash)) === 0) {
          await safePut(keyFor(fileHash), buffer);
          uploaded = true;
        }
      }
      try {
        const saved = await environments.save({
          projectId,
          fileHash,
          bytes: buffer.length,
          sizeMm,
          originalFileName: originalFileName || current?.originalFileName || 'environment.glb',
          isDefault: false,
          uploadedBy,
          lighting: current?.lighting,
          surroundings: current?.surroundings,
        });
        if (current && current.fileHash !== fileHash) await forget(current.fileHash);
        return publicEnvironment(saved);
      } catch (err) {
        if (uploaded) await forget(fileHash);
        throw err;
      }
    },

    async restoreDefault(projectId) {
      ensureStorage();
      const current = await environments.get(projectId);
      const restored = await writeDefault(projectId, current?.fileHash || null);
      if (!restored) fail('Default environment file is missing', 'NOT_FOUND');
      return restored;
    },

    async updateSettings(projectId, input) {
      const current = await this.currentRecord(projectId);
      let lighting;
      let surroundings;
      try {
        lighting = parseLighting(input?.lighting);
        surroundings = parseSurroundings(input?.surroundings);
      } catch (err) {
        if (err.code === 'BAD_SETTINGS') throw err;
        fail('Lighting settings are invalid', 'BAD_SETTINGS');
      }
      const saved = await environments.save({
        ...current,
        lighting,
        surroundings,
        updatedAt: new Date().toISOString(),
      });
      return publicEnvironment(saved);
    },

    async currentRecord(projectId) {
      let current = await environments.get(projectId);
      if (!current) {
        await this.attachDefault(projectId);
        current = await environments.get(projectId);
      }
      if (!current) fail('Environment not found', 'NOT_FOUND');
      return current;
    },

    async signedUrl(projectId) {
      ensureStorage();
      const current = await this.currentRecord(projectId);
      try {
        return await storage.signedGetUrl(keyFor(current.fileHash), 300);
      } catch {
        fail('Could not create a download link', 'LINK_FAILED');
      }
      return '';
    },

    async readFile(projectId) {
      ensureStorage();
      const current = await this.currentRecord(projectId);
      try {
        return await storage.get(keyFor(current.fileHash));
      } catch {
        fail('Could not load the model', 'LINK_FAILED');
      }
      return Buffer.alloc(0);
    },

    async removeProject(projectId) {
      const current = await environments.remove(projectId);
      if (current) await forget(current.fileHash);
    },

    async attachDefaultToAll(projects) {
      let attached = 0;
      for (const project of projects || []) {
        const before = await environments.get(project.id);
        if (before) continue;
        const next = await this.attachDefault(project.id);
        if (next) attached += 1;
      }
      if (attached > 0) log(`Environment: default attached to ${attached} project(s)`);
      return attached;
    },
  };
}
