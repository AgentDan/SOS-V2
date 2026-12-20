import { allTexts, asTexts, LANGS } from '../../../shared/lang.js';
import { formatFileSize, formatModelDate, formatSizeMm } from './models.js';

const SKU_PATTERN = /^[\p{L}0-9._-]{1,40}$/u;
const PRICE_MESSAGE = 'Price must be a number from 0 to 1000000 with at most two decimal places';

export function productHasModel(product) {
  return Boolean(product?.modelId);
}

function productTypeId(product) {
  return product?.typeId || product?.type?.id || '';
}

export function filterProducts(products = [], { query = '', typeId = 'all' } = {}) {
  const needle = String(query || '').trim().toLowerCase();
  const selectedType = String(typeId || 'all');
  return products.filter((product) => {
    if (selectedType !== 'all' && productTypeId(product) !== selectedType) return false;
    if (!needle) return true;
    const sku = String(product.sku || '').toLowerCase();
    const names = allTexts(product.name).map((name) => name.toLowerCase());
    return sku.includes(needle) || names.some((name) => name.includes(needle));
  });
}

export function productTypeChips(products = []) {
  const chips = [{ id: 'all', label: 'All', count: products.length }];
  const seen = [];
  for (const product of products) {
    const id = productTypeId(product);
    if (!id || seen.includes(id)) continue;
    seen.push(id);
    chips.push({
      id,
      label: product.type?.name || 'Unknown type',
      count: products.filter((item) => productTypeId(item) === id).length,
    });
  }
  return chips;
}

export function formatPriceEur(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return '';
  const cents = Math.round(number * 100);
  const euros = cents / 100;
  if (cents % 100 === 0) return `€ ${euros}`;
  return `€ ${euros.toFixed(2)}`;
}

export function formatPriceInput(value) {
  const labeled = formatPriceEur(value);
  return labeled.startsWith('€ ') ? labeled.slice(2) : '';
}

export function formatProductSize(model) {
  const size = model?.sizeMm;
  if (!size || !Number.isFinite(Number(size.x)) || !Number.isFinite(Number(size.y)) || !Number.isFinite(Number(size.z))) {
    return '—';
  }
  return `${size.x}×${size.y}×${size.z}`;
}

export function modelSizeLabel(model) {
  const size = formatProductSize(model);
  if (size === '—') return 'Size appears when a 3D model is selected';
  return `Size from the model: ${size} mm`;
}

export function productModelMeta(model) {
  if (!model) return null;
  const size = formatSizeMm(model.sizeMm);
  return {
    name: model.name || '',
    size: size ? `${size} mm` : '',
    file: formatFileSize(model.bytes),
    uploadedBy: model.uploadedBy || '',
    uploadedAt: formatModelDate(model.createdAt),
  };
}

export function removeModelMessage(sku) {
  return `Remove the 3D model from ${sku}? This cannot be undone.`;
}

function skuError(value) {
  if (typeof value !== 'string' || !value.trim()) return 'SKU is required';
  if (!SKU_PATTERN.test(value.trim())) {
    return 'SKU must be 1-40 characters and use only letters, digits, hyphens, underscores, and dots';
  }
  return '';
}

function nameErrors(value) {
  const texts = asTexts(value);
  const errors = {};
  LANGS.forEach((lang) => {
    if (!texts[lang].trim()) errors[lang] = 'Name is required in all 3 languages';
    else if (texts[lang].trim().length > 120) errors[lang] = 'Name must be 120 characters or fewer';
  });
  return errors;
}

function priceError(value) {
  if (typeof value === 'number') {
    if (!Number.isFinite(value) || value < 0 || value > 1000000) return PRICE_MESSAGE;
    const text = String(value);
    const fraction = text.includes('.') ? text.split('.')[1] : '';
    if (fraction.length > 2) return PRICE_MESSAGE;
    return '';
  }
  const text = String(value ?? '').trim();
  if (!text) return 'Price is required';
  if (!/^\d+(\.\d{1,2})?$/.test(text) || Number(text) > 1000000) return PRICE_MESSAGE;
  return '';
}

function depthError(value) {
  const text = String(value ?? '').trim();
  if (!/^\d+$/.test(text) || Number(text) > 5000) return 'Depth must be a whole number from 0 to 5000';
  return '';
}

function typeIdError(value, typeIds) {
  if (typeof value !== 'string' || !value.trim()) return 'Type is required';
  if (Array.isArray(typeIds) && !typeIds.includes(value.trim())) return 'Unknown type';
  return '';
}

export function productFieldErrors(input = {}, typeIds) {
  return {
    sku: skuError(input.sku),
    name: nameErrors(input.name),
    typeId: typeIdError(input.typeId, typeIds),
    priceEur: priceError(input.priceEur),
    useZoneDepthMm: input.useZoneDepthMm === undefined ? '' : depthError(input.useZoneDepthMm),
  };
}

export function productHasErrors(errors) {
  return Object.values(errors).some((value) => {
    if (value && typeof value === 'object') return Object.values(value).some(Boolean);
    return Boolean(value);
  });
}

export function nameErrorMap(errors) {
  if (errors?.name && typeof errors.name === 'object') return errors.name;
  const map = {};
  LANGS.forEach((lang) => {
    if (errors?.[`name.${lang}`]) map[lang] = errors[`name.${lang}`];
  });
  return map;
}
