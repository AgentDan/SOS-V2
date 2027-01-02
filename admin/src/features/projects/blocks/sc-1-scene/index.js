import { asObject } from '../shared/phrases.js';

export const code = 'SC-1';
export const title = 'Scene';
export const shortTitle = 'Scene';
export const description = 'Это витрина: показывает клиенту комнату в том виде, какой она стала.';
export const inCode = true;
export const diagramCaption = 'собрать сцену';
export const boardCaption = 'сцена';
export const settings = 'вкладки Catalog и Placement';
export const settingsLinks = [
  { kind: 'tab', tab: 'catalog', label: 'вкладка Catalog' },
  { kind: 'tab', tab: 'placement', label: 'вкладка Placement' },
];

export function phrase(step) {
  const scene = asObject(asObject(step.output)?.scene) || asObject(step.output);
  const items = Array.isArray(scene?.items) ? scene.items : null;
  if (!items) return '';
  const names = items
    .map((item) => (typeof item?.name === 'string' ? item.name.trim() : ''))
    .filter(Boolean);
  if (!items.length) return 'На сцене пусто';
  if (!names.length) return '';
  return `На сцене: ${names.join(', ')}`;
}
