import { escapeHtml } from '../../shared/lib/escapeHtml.js';
import {
  CATALOG_TABS,
  SAMPLE_PRODUCTS,
  catalogAddress,
  catalogChips,
  catalogTabFromSearch,
  catalogTypeFromSearch,
  productsForType,
} from './model.js';

function formatPrice(value) {
  return `€ ${value}`;
}

function tabsHtml(tab) {
  return CATALOG_TABS.map((item) => {
    const current = item.id === tab ? ' aria-current="page"' : '';
    const active = item.id === tab ? ' is-active' : '';
    return `<a class="catalog-tab${active}" href="${catalogAddress({ tab: item.id })}"${current}>${escapeHtml(item.label)}</a>`;
  }).join('');
}

function chipsHtml(type) {
  return catalogChips(SAMPLE_PRODUCTS)
    .map((chip) => {
      const current = chip.id === type ? ' aria-current="true"' : '';
      const active = chip.id === type ? ' is-active' : '';
      return `<a class="catalog-chip${active}" href="${catalogAddress({ tab: 'products', type: chip.id })}"${current}>${escapeHtml(chip.label)} · ${chip.count}</a>`;
    })
    .join('');
}

function modelCell(product) {
  if (!product.hasModel) return '<span class="catalog-model is-missing">No</span>';
  return '<span class="catalog-model"><span class="catalog-model-dot" aria-hidden="true"></span>Yes</span>';
}

function tableHtml(products) {
  const rows = products
    .map(
      (product) => `
        <tr>
          <td>
            <span class="catalog-sku">${escapeHtml(product.sku)}</span>
            <span class="catalog-name">${escapeHtml(product.name)}</span>
          </td>
          <td>${escapeHtml(product.type)}</td>
          <td>${escapeHtml(product.sizeMm)}</td>
          <td>${modelCell(product)}</td>
          <td>${escapeHtml(formatPrice(product.priceEur))}</td>
        </tr>
      `,
    )
    .join('');

  return `
    <div class="catalog-table-wrap">
      <table class="catalog-table">
        <thead>
          <tr>
            <th scope="col">Product</th>
            <th scope="col">Type</th>
            <th scope="col">Size mm</th>
            <th scope="col">3D</th>
            <th scope="col">Price</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    </div>
  `;
}

export function renderCatalogView({ search = '' } = {}) {
  const tab = catalogTabFromSearch(search);
  const type = tab === 'products' ? catalogTypeFromSearch(search) : 'all';
  const body =
    tab === 'products'
      ? `<div class="catalog-chips">${chipsHtml(type)}</div>${tableHtml(productsForType(type))}`
      : '<p class="catalog-soon">Coming soon</p>';

  return `
    <section class="catalog-page">
      <div class="catalog-head">
        <h1>Catalog</h1>
        <button type="button" class="catalog-add">+ Add product</button>
      </div>
      <div class="catalog-tabs" role="navigation" aria-label="Catalog">${tabsHtml(tab)}</div>
      <div class="catalog-panel">${body}</div>
    </section>
  `;
}

export function ensureCatalogTab() {
  if (typeof location === 'undefined') return '';
  const params = new URLSearchParams(location.search);
  if (params.get('tab')) return location.search;
  params.set('tab', 'products');
  const next = `?${params.toString()}`;
  if (typeof history !== 'undefined') {
    history.replaceState(null, '', `${location.pathname}${next}${location.hash || '#/catalog'}`);
  }
  return next;
}
