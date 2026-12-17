import { publicType } from './store.js';

function fail(message, code, field) {
  const error = new Error(message);
  error.code = code;
  error.field = field;
  throw error;
}

function readName(name) {
  if (typeof name !== 'string' || !name.trim()) fail('Type name is required', 'FIELD', 'name');
  const value = name.trim();
  if (value.length > 40) fail('Type name must be 40 characters or fewer', 'FIELD', 'name');
  return value;
}

function usedByMessage(items) {
  const skus = items
    .map((item) => item.sku)
    .sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase()));
  const shown = skus.slice(0, 5);
  const rest = skus.length - shown.length;
  const list = rest > 0 ? `${shown.join(', ')} and ${rest} more` : shown.join(', ');
  return `This type is used by ${skus.length} product(s): ${list}`;
}

export function createTypesService({ types, findProductsByType }) {
  return {
    async list(projectId) {
      const cards = await types.list(projectId);
      return cards.map(publicType);
    },

    async create({ projectId, name, createdBy }) {
      const typeName = readName(name);
      if (await types.findByName(projectId, typeName)) {
        fail('This type name is already used in this project', 'TAKEN', 'name');
      }
      try {
        const created = await types.create({ projectId, name: typeName, createdBy });
        return publicType(created);
      } catch (err) {
        if (err.code === 'TYPE_TAKEN') fail('This type name is already used in this project', 'TAKEN', 'name');
        throw err;
      }
    },

    async remove({ projectId, typeId }) {
      const current = await types.get(projectId, typeId);
      if (!current) fail('Type not found', 'NOT_FOUND');
      const used = findProductsByType ? await findProductsByType(projectId, current.name) : [];
      if (used.length) fail(usedByMessage(used), 'IN_USE');
      const removed = await types.remove(projectId, typeId);
      if (!removed) fail('Type not found', 'NOT_FOUND');
    },

    countByProject(projectId) {
      return types.countByProject(projectId);
    },

    removeProject(projectId) {
      return types.removeProject(projectId);
    },
  };
}
