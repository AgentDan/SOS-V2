import { escapeHtml } from '../../../shared/lib/escapeHtml.js';

const TABS = [
  { id: 'products', label: 'Products', countKey: 'products' },
  { id: 'types', label: 'Types', countKey: 'types' },
  { id: 'kits', label: 'Kits', countKey: 'kits' },
  { id: 'models', label: '3D models', countKey: 'models' },
  { id: 'rooms', label: 'Rooms', countKey: 'rooms' },
];

export function renderCatalogTabs({ counts, section }) {
  return `
    <div class="catalog-pills" role="tablist" aria-label="Catalog">
      ${TABS.map((tab) => {
        const active = tab.id === section ? ' is-active' : '';
        const selected = tab.id === section ? 'true' : 'false';
        const count = counts?.[tab.countKey] ?? 0;
        return `<button type="button" class="catalog-pill${active}" role="tab" aria-selected="${selected}" data-catalog-section="${tab.id}">${escapeHtml(tab.label)} <span>${count}</span></button>`;
      }).join('')}
    </div>
  `;
}
