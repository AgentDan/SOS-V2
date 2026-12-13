import { randomUUID } from 'node:crypto';

export const USER_ROLES = ['dev', 'admin', 'client'];

export function normalizeLogin(login) {
  return String(login).toLowerCase();
}

export function isUserActive(user) {
  if (!user) return false;
  if (typeof user.active === 'boolean') return user.active;
  if (user.disabled === true) return false;
  return true;
}

export function publicUser(user) {
  const type = user.role || user.type || null;
  return {
    id: user.id,
    login: user.login,
    type,
    role: type,
    active: isUserActive(user),
    createdAt: user.createdAt || null,
    createdBy: user.createdBy || null,
    lastLoginAt: user.lastLoginAt || null,
    projectId: user.projectId || null,
  };
}

function toUser(doc) {
  if (!doc) return null;
  const active = isUserActive(doc);
  return {
    id: doc.id,
    login: doc.login,
    role: doc.role,
    passwordHash: doc.passwordHash,
    disabled: !active,
    active,
    createdAt: doc.createdAt || null,
    createdBy: doc.createdBy || null,
    lastLoginAt: doc.lastLoginAt || null,
    projectId: doc.projectId || null,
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

    async create({
      login,
      role,
      passwordHash,
      disabled = false,
      active,
      createdBy = null,
      lastLoginAt = null,
      projectId = null,
    }) {
      await ready();
      const isActive = typeof active === 'boolean' ? active : !disabled;
      const user = {
        id: randomUUID(),
        login,
        role,
        passwordHash,
        disabled: !isActive,
        active: isActive,
        createdAt: new Date().toISOString(),
        createdBy: createdBy || null,
        lastLoginAt: lastLoginAt || null,
        projectId: projectId || null,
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
      const existing = toUser(await collection.findOne({ id }));
      if (!existing) return null;
      await collection.deleteOne({ id });
      return existing;
    },

    async update(id, patch) {
      await ready();
      const current = toUser(await collection.findOne({ id }));
      if (!current) return null;
      const next = { ...current };
      if (patch.role !== undefined) next.role = patch.role;
      if (patch.active !== undefined) {
        next.active = Boolean(patch.active);
        next.disabled = !next.active;
      }
      if (patch.disabled !== undefined) {
        next.disabled = Boolean(patch.disabled);
        next.active = !next.disabled;
      }
      if (patch.passwordHash !== undefined) next.passwordHash = patch.passwordHash;
      if (patch.login !== undefined) next.login = patch.login;
      if (patch.lastLoginAt !== undefined) next.lastLoginAt = patch.lastLoginAt;
      if (patch.createdBy !== undefined) next.createdBy = patch.createdBy;
      if (patch.projectId !== undefined) next.projectId = patch.projectId || null;
      try {
        await collection.updateOne(
          { id },
          {
            $set: {
              login: next.login,
              role: next.role,
              passwordHash: next.passwordHash,
              disabled: next.disabled,
              active: next.active,
              createdAt: next.createdAt,
              createdBy: next.createdBy,
              lastLoginAt: next.lastLoginAt,
              projectId: next.projectId || null,
              loginKey: normalizeLogin(next.login),
            },
          },
        );
      } catch (err) {
        if (err.code === 11000) throw takenError();
        throw err;
      }
      return next;
    },

    async clearProject(projectId) {
      await ready();
      await collection.updateMany({ projectId }, { $set: { projectId: null } });
    },
  };
}
