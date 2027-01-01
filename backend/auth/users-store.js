import { randomUUID } from 'node:crypto';

export const USER_ROLES = ['dev', 'admin', 'client'];
export const USER_STATUSES = ['active', 'disabled', 'archived'];

export function normalizeLogin(login) {
  return String(login).toLowerCase();
}

export function readUserStatus(user) {
  if (!user) return 'disabled';
  const status = typeof user.status === 'string' ? user.status.trim().toLowerCase() : '';
  if (USER_STATUSES.includes(status)) return status;
  if (user.active === false || user.disabled === true) return 'disabled';
  return 'active';
}

export function isUserActive(user) {
  return readUserStatus(user) === 'active';
}

export function readUserTest(user) {
  const role = user?.role || user?.type || null;
  return role === 'client' && user?.test === true;
}

function statusFlags(status) {
  const next = USER_STATUSES.includes(status) ? status : 'active';
  return {
    status: next,
    active: next === 'active',
    disabled: next !== 'active',
  };
}

export function publicUser(user) {
  const type = user.role || user.type || null;
  const status = readUserStatus(user);
  return {
    id: user.id,
    login: user.login,
    type,
    role: type,
    status,
    active: status === 'active',
    createdAt: user.createdAt || null,
    createdBy: user.createdBy || null,
    lastLoginAt: user.lastLoginAt || null,
    projectId: user.projectId || null,
    test: readUserTest(user),
  };
}

function toUser(doc) {
  if (!doc) return null;
  const flags = statusFlags(readUserStatus(doc));
  return {
    id: doc.id,
    login: doc.login,
    role: doc.role,
    passwordHash: doc.passwordHash,
    status: flags.status,
    disabled: flags.disabled,
    active: flags.active,
    createdAt: doc.createdAt || null,
    createdBy: doc.createdBy || null,
    lastLoginAt: doc.lastLoginAt || null,
    projectId: doc.projectId || null,
    test: readUserTest(doc),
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
      status,
      createdBy = null,
      lastLoginAt = null,
      projectId = null,
      test = false,
    }) {
      await ready();
      const flags = statusFlags(
        USER_STATUSES.includes(status)
          ? status
          : typeof active === 'boolean'
            ? active
              ? 'active'
              : 'disabled'
            : disabled
              ? 'disabled'
              : 'active',
      );
      const user = {
        id: randomUUID(),
        login,
        role,
        passwordHash,
        status: flags.status,
        disabled: flags.disabled,
        active: flags.active,
        createdAt: new Date().toISOString(),
        createdBy: createdBy || null,
        lastLoginAt: lastLoginAt || null,
        projectId: projectId || null,
        test: role === 'client' && test === true,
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
      if (patch.status !== undefined) {
        const wanted = typeof patch.status === 'string' ? patch.status.trim().toLowerCase() : '';
        if (USER_STATUSES.includes(wanted)) Object.assign(next, statusFlags(wanted));
      } else if (patch.active !== undefined) {
        Object.assign(next, statusFlags(patch.active ? 'active' : 'disabled'));
      } else if (patch.disabled !== undefined) {
        Object.assign(next, statusFlags(patch.disabled ? 'disabled' : 'active'));
      }
      if (patch.passwordHash !== undefined) next.passwordHash = patch.passwordHash;
      if (patch.login !== undefined) next.login = patch.login;
      if (patch.lastLoginAt !== undefined) next.lastLoginAt = patch.lastLoginAt;
      if (patch.createdBy !== undefined) next.createdBy = patch.createdBy;
      if (patch.projectId !== undefined) next.projectId = patch.projectId || null;
      if (next.role !== 'client') next.test = false;
      else if (patch.test !== undefined) next.test = patch.test === true;
      else next.test = current.test === true;
      try {
        await collection.updateOne(
          { id },
          {
            $set: {
              login: next.login,
              role: next.role,
              passwordHash: next.passwordHash,
              status: next.status,
              disabled: next.disabled,
              active: next.active,
              createdAt: next.createdAt,
              createdBy: next.createdBy,
              lastLoginAt: next.lastLoginAt,
              projectId: next.projectId || null,
              test: next.test === true,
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
