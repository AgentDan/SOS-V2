import { randomUUID } from 'node:crypto';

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

function toUser(doc) {
  if (!doc) return null;
  return {
    id: doc.id,
    login: doc.login,
    role: doc.role,
    passwordHash: doc.passwordHash,
    disabled: Boolean(doc.disabled),
    createdAt: doc.createdAt,
  };
}

function takenError() {
  const error = new Error('LOGIN_TAKEN');
  error.code = 'LOGIN_TAKEN';
  return error;
}

export function createUsersStore(collection) {
  let indexesReady = null;

  function ready() {
    if (!indexesReady) {
      indexesReady = collection.createIndex({ loginKey: 1 }, { unique: true });
    }
    return indexesReady;
  }

  return {
    async list() {
      await ready();
      const docs = await collection.find({}).sort({ createdAt: 1 }).toArray();
      return docs.map(toUser);
    },

    async count() {
      await ready();
      return collection.countDocuments();
    },

    async findById(id) {
      await ready();
      return toUser(await collection.findOne({ id }));
    },

    async findByLogin(login) {
      await ready();
      return toUser(await collection.findOne({ loginKey: normalizeLogin(login) }));
    },

    async create({ login, role, passwordHash, disabled = false }) {
      await ready();
      const user = {
        id: randomUUID(),
        login,
        role,
        passwordHash,
        disabled: Boolean(disabled),
        createdAt: new Date().toISOString(),
      };
      try {
        await collection.insertOne({ ...user, loginKey: normalizeLogin(login) });
      } catch (err) {
        if (err.code === 11000) throw takenError();
        throw err;
      }
      return user;
    },

    async remove(id) {
      await ready();
      const existing = await toUser(await collection.findOne({ id }));
      if (!existing) return null;
      await collection.deleteOne({ id });
      return existing;
    },

    async update(id, patch) {
      await ready();
      const current = await toUser(await collection.findOne({ id }));
      if (!current) return null;
      const next = { ...current };
      if (patch.role !== undefined) next.role = patch.role;
      if (patch.disabled !== undefined) next.disabled = Boolean(patch.disabled);
      if (patch.passwordHash !== undefined) next.passwordHash = patch.passwordHash;
      if (patch.login !== undefined) next.login = patch.login;
      try {
        await collection.updateOne({ id }, { $set: { ...next, loginKey: normalizeLogin(next.login) } });
      } catch (err) {
        if (err.code === 11000) throw takenError();
        throw err;
      }
      return next;
    },
  };
}
