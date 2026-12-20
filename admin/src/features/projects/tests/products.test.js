import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { formatModelDate } from '../model/models.js';
import {
  filterProducts,
  formatPriceEur,
  formatProductSize,
  modelSizeLabel,
  productFieldErrors,
  productHasErrors,
  productModelMeta,
  productTypeChips,
  removeModelMessage,
} from '../model/products.js';

function sameTexts(value) {
  if (value && typeof value === 'object' && !Array.isArray(value)) return value;
  const text = typeof value === 'string' ? value : '';
  return { ru: text, en: text, sr: text };
}

const products = [
  { id: '1', sku: 'DESK-1', name: sameTexts('Oak desk'), typeId: 'desk', type: { id: 'desk', name: 'Desk' }, modelId: 'm1', priceEur: 189 },
  { id: '2', sku: 'LAMP.2', name: { ru: 'Лампа', en: 'Lamp', sr: 'Svetiljka' }, typeId: 'light', type: { id: 'light', name: 'Light' }, modelId: null, priceEur: 189.5 },
  { id: '3', sku: 'CUP', name: sameTexts('Cup'), typeId: 'desk', type: { id: 'desk', name: 'Desk' }, modelId: '', priceEur: 4 },
];

describe('filterProducts', () => {
  it('searches sku and name', () => {
    assert.deepEqual(filterProducts(products, { query: 'desk' }).map((product) => product.id), ['1']);
    assert.deepEqual(filterProducts(products, { query: 'LAMP' }).map((product) => product.id), ['2']);
    assert.deepEqual(filterProducts(products, { query: 'svetiljka' }).map((product) => product.id), ['2']);
    assert.deepEqual(filterProducts(products, { query: 'oak' }).map((product) => product.id), ['1']);
    assert.equal(filterProducts(products, { query: 'missing' }).length, 0);
  });

  it('keeps products of the selected type and combines that with search', () => {
    assert.deepEqual(filterProducts(products, { typeId: 'desk' }).map((product) => product.id), ['1', '3']);
    assert.deepEqual(filterProducts(products, { typeId: 'light' }).map((product) => product.id), ['2']);
    assert.deepEqual(filterProducts(products, { typeId: 'all' }).map((product) => product.id), ['1', '2', '3']);
    assert.deepEqual(filterProducts(products, { query: 'cup', typeId: 'desk' }).map((product) => product.id), ['3']);
    assert.equal(filterProducts(products, { query: 'cup', typeId: 'light' }).length, 0);
  });
});

describe('productTypeChips', () => {
  it('lists All and each type that products use', () => {
    assert.deepEqual(productTypeChips(products), [
      { id: 'all', label: 'All', count: 3 },
      { id: 'desk', label: 'Desk', count: 2 },
      { id: 'light', label: 'Light', count: 1 },
    ]);
    assert.deepEqual(productTypeChips([]), [{ id: 'all', label: 'All', count: 0 }]);
  });
});

describe('product price and size', () => {
  it('shows cents only when the price needs them, and takes size from the model', () => {
    assert.equal(formatPriceEur(189), '€ 189');
    assert.equal(formatPriceEur(189.5), '€ 189.50');
    assert.equal(formatPriceEur(189.5), '€ 189.50');
    assert.equal(formatProductSize({ sizeMm: { x: 800, y: 700, z: 600 } }), '800×700×600');
    assert.equal(formatProductSize(null), '—');
    assert.equal(modelSizeLabel(null), 'Size appears when a 3D model is selected');
    assert.equal(
      modelSizeLabel({ sizeMm: { x: 800, y: 700, z: 600 } }),
      'Size from the model: 800×700×600 mm',
    );
    const createdAt = '2026-06-15T12:00:00.000Z';
    assert.deepEqual(
      productModelMeta({
        name: 'Desk',
        sizeMm: { x: 800, y: 700, z: 600 },
        bytes: 1.5 * 1024 * 1024,
        uploadedBy: 'ada',
        createdAt,
      }),
      {
        name: 'Desk',
        size: '800×700×600 mm',
        file: '1.5 MB',
        uploadedBy: 'ada',
        uploadedAt: formatModelDate(createdAt),
      },
    );
    assert.equal(productModelMeta(null), null);
    assert.equal(removeModelMessage('DESK-1'), 'Remove the 3D model from DESK-1? This cannot be undone.');
  });
});

describe('product fields', () => {
  it('checks sku, name, typeId, price and depth before submit', () => {
    const valid = productFieldErrors({
      sku: 'DESK-1',
      name: sameTexts('Oak desk'),
      typeId: 'desk',
      priceEur: '189.50',
      useZoneDepthMm: '700',
    }, ['desk']);
    assert.equal(productHasErrors(valid), false);

    const empty = productFieldErrors({ sku: ' ', name: '', typeId: '', priceEur: '' });
    assert.equal(empty.sku, 'SKU is required');
    assert.equal(empty.name.ru, 'Name is required in all 3 languages');
    assert.equal(empty.typeId, 'Type is required');
    assert.equal(empty.priceEur, 'Price is required');

    const bad = productFieldErrors({
      sku: 'bad sku',
      name: sameTexts('n'),
      typeId: 'desk',
      priceEur: '1.234',
      useZoneDepthMm: '-1',
    }, ['desk']);
    assert.ok(bad.sku);
    assert.equal(bad.priceEur, 'Price must be a number from 0 to 1000000 with at most two decimal places');
    assert.equal(bad.useZoneDepthMm, 'Depth must be a whole number from 0 to 5000');

    const negative = productFieldErrors({ sku: 'A', name: sameTexts('N'), typeId: 'desk', priceEur: '-1' });
    assert.equal(negative.priceEur, 'Price must be a number from 0 to 1000000 with at most two decimal places');

    const unknown = productFieldErrors({ sku: 'A', name: sameTexts('N'), typeId: 'gone', priceEur: '1' }, ['desk']);
    assert.equal(unknown.typeId, 'Unknown type');
  });
});
