import { randomUUID } from 'node:crypto';
import { asTexts } from '../../i18n/texts.js';

export function skuKey(sku) {
  return String(sku).trim().toLowerCase();
}

function toProduct(doc) {
  if (!doc) return null;
  return {
    id: doc.id,
    projectId: doc.projectId,
    sku: doc.sku,
    skuKey: doc.skuKey,
    name: asTexts(doc.name),
    typeId: doc.typeId ?? null,
    priceCents: doc.priceCents,
    modelId: doc.modelId ?? null,
    useZoneDepthMm: doc.useZoneDepthMm,
    createdBy: doc.createdBy,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

function takenError() {
  const error = new Error('PRODUCT_TAKEN');
  error.code = 'PRODUCT_TAKEN';
  return error;
}

export function createProductsStore(collection) {
  let indexesReady = null;

  function ready() {
    if (!indexesReady) {
      indexesReady = collection.createIndex({ projectId: 1, skuKey: 1 }, { unique: true });
    }
    return indexesReady;
  }

  return {
    async list(projectId) {
      await ready();
      const docs = await collection.find({ projectId }).sort({ skuKey: 1 }).toArray();
      return docs.map(toProduct);
    },

    async get(projectId, id) {
      await ready();
      return toProduct(await collection.findOne({ projectId, id }));
    },

    async findBySku(projectId, sku) {
      await ready();
      return toProduct(await collection.findOne({ projectId, skuKey: skuKey(sku) }));
    },

    async listByModel(projectId, modelId) {
      await ready();
      const docs = await collection.find({ projectId, modelId }).sort({ skuKey: 1 }).toArray();
      return docs.map(toProduct);
    },

    async listByType(projectId, typeId) {
      await ready();
      const docs = await collection.find({ projectId, typeId }).sort({ skuKey: 1 }).toArray();
      return docs.map(toProduct);
    },

    async countByType(projectId, typeId) {
      await ready();
      return collection.countDocuments({ projectId, typeId });
    },

    async listWithoutTypeId() {
      await ready();
      const docs = await collection.find({
        $or: [{ typeId: { $exists: false } }, { typeId: null }, { typeId: '' }],
      }).toArray();
      return docs.map((doc) => ({
        id: doc.id,
        projectId: doc.projectId,
        legacyType: typeof doc.type === 'string' ? doc.type : '',
      }));
    },

    async assignTypeId(projectId, id, typeId) {
      await ready();
      const result = await collection.updateOne(
        { projectId, id },
        { $set: { typeId, updatedAt: new Date().toISOString() }, $unset: { type: '' } },
      );
      return result.matchedCount > 0;
    },

    async create(input) {
      await ready();
      const now = new Date().toISOString();
      const product = {
        id: randomUUID(),
        projectId: input.projectId,
        sku: input.sku,
        skuKey: skuKey(input.sku),
        name: input.name,
        typeId: input.typeId,
        priceCents: input.priceCents,
        modelId: input.modelId ?? null,
        useZoneDepthMm: input.useZoneDepthMm,
        createdBy: input.createdBy,
        createdAt: now,
        updatedAt: now,
      };
      try {
        await collection.insertOne(product);
      } catch (err) {
        if (err.code === 11000) throw takenError();
        throw err;
      }
      return product;
    },

    async update(projectId, id, patch) {
      await ready();
      const current = toProduct(await collection.findOne({ projectId, id }));
      if (!current) return null;
      const next = {
        ...current,
        sku: patch.sku !== undefined ? patch.sku : current.sku,
        name: patch.name !== undefined ? patch.name : current.name,
        typeId: patch.typeId !== undefined ? patch.typeId : current.typeId,
        priceCents: patch.priceCents !== undefined ? patch.priceCents : current.priceCents,
        modelId: patch.modelId !== undefined ? patch.modelId : current.modelId,
        useZoneDepthMm: patch.useZoneDepthMm !== undefined ? patch.useZoneDepthMm : current.useZoneDepthMm,
        updatedAt: new Date().toISOString(),
      };
      next.skuKey = skuKey(next.sku);
      try {
        await collection.updateOne(
          { projectId, id },
          {
            $set: {
              sku: next.sku,
              skuKey: next.skuKey,
              name: next.name,
              typeId: next.typeId,
              priceCents: next.priceCents,
              modelId: next.modelId,
              useZoneDepthMm: next.useZoneDepthMm,
              updatedAt: next.updatedAt,
            },
            $unset: { type: '' },
          },
        );
      } catch (err) {
        if (err.code === 11000) throw takenError();
        throw err;
      }
      return next;
    },

    async remove(projectId, id) {
      await ready();
      const existing = toProduct(await collection.findOne({ projectId, id }));
      if (!existing) return null;
      await collection.deleteOne({ projectId, id });
      return existing;
    },

    async countByProject(projectId) {
      await ready();
      return collection.countDocuments({ projectId });
    },

    async removeProject(projectId) {
      await ready();
      await collection.deleteMany({ projectId });
    },
  };
}
