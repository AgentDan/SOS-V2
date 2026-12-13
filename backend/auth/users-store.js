import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { atomicWriteJson, createWriteQueue, readJsonFile } from './atomic-write.js';

export const USER_ROLES = ['dev', 'admin', 'client'];

export function normalizeLogin(login) {
  return String(login).toLowerCase();
}

export function publicUser(user) {
  return {
    id: user.id,
    login: user.login,
    role: user.role,
    disabled: Boolean(user.disabled),
    createdAt: user.createdAt,
  };
}

export function createUsersStore(dataDir) {
  const filePath = path.join(dataDir, 'users.json');
  const enqueue = createWriteQueue();

  async function load() {
    const data = await readJsonFile(filePath, { users: [] });
    const users = Array.isArray(data?.users) ? data.users : [];
    return { users };
  }

  async function save(data) {
    await atomicWriteJson(filePath, { users: data.users });
  }

  return {
    filePath,

    async list() {
      const data = await load();
      return data.users.slice();
    },

    async count() {
      const data = await load();
      return data.users.length;
    },

    async findById(id) {
      const data = await load();
      return data.users.find((user) => user.id === id) || null;
    },

    async findByLogin(login) {
      const needle = normalizeLogin(login);
      const data = await load();
      return data.users.find((user) => normalizeLogin(user.login) === needle) || null;
    },

    async create({ login, role, passwordHash, disabled = false }) {
      return enqueue(async () => {
        const data = await load();
        const needle = normalizeLogin(login);
        if (data.users.some((user) => normalizeLogin(user.login) === needle)) {
          const error = new Error('LOGIN_TAKEN');
          error.code = 'LOGIN_TAKEN';
          throw error;
        }
        const user = {
          id: randomUUID(),
          login,
          role,
          passwordHash,
          disabled: Boolean(disabled),
          createdAt: new Date().toISOString(),
        };
        data.users.push(user);
        await save(data);
        return user;
      });
    },

    async remove(id) {
      return enqueue(async () => {
        const data = await load();
        const index = data.users.findIndex((user) => user.id === id);
        if (index < 0) return null;
        const [removed] = data.users.splice(index, 1);
        await save(data);
        return removed;
      });
    },

    async update(id, patch) {
      return enqueue(async () => {
        const data = await load();
        const index = data.users.findIndex((user) => user.id === id);
        if (index < 0) return null;
        const current = data.users[index];
        const next = { ...current };
        if (patch.role !== undefined) next.role = patch.role;
        if (patch.disabled !== undefined) next.disabled = Boolean(patch.disabled);
        if (patch.passwordHash !== undefined) next.passwordHash = patch.passwordHash;
        if (patch.login !== undefined) next.login = patch.login;
        data.users[index] = next;
        await save(data);
        return next;
      });
    },
  };
}
