import { escapeHtml } from '../../../shared/lib/escapeHtml.js';
import { countWithoutModel } from '../model/project.js';

function flag(hasModel) {
  return hasModel
    ? '<span class="model-flag is-yes">yes</span>'
    : '<span class="model-flag is-no">no</span>';
}

export function renderProductsTable({ project, products, query, chip, selectedId }) {
  const all = project.products.length;
  const missing = countWithoutModel(project.products);
  const chips = [
    { id: 'all', label: `All · ${all}` },
    { id: 'no-3d', label: `No 3D model · ${missing}` },
    { id: 'desks', label: 'Desks' },
  ];
  const rows = products.length
    ? products
        .map((product) => {
          const selected = product.id === selectedId ? ' is-selected' : '';
          return `
            <tr class="product-row${selected}" data-product-id="${escapeHtml(product.id)}" tabindex="0">
              <td>
                <span class="product-sku">${escapeHtml(product.sku)}</span>
                <span class="product-title">${escapeHtml(product.name)}</span>
              </td>
              <td>${escapeHtml(product.type)}</td>
              <td>${escapeHtml(product.sizeMm)}</td>
              <td>${flag(product.hasModel)}</td>
              <td>€ ${escapeHtml(product.priceEur)}</td>
            </tr>
          `;
        })
        .join('')
    : '<tr><td colspan="5" class="product-empty">No products match</td></tr>';
  return `
    <div class="products-tools">
      <label class="product-search" for="product-search">
        <span class="visually-hidden">Search products</span>
        <input id="product-search" type="search" placeholder="Search products" value="${escapeHtml(query)}" />
      </label>
      <div class="product-chips">
        ${chips
          .map((item) => {
            const active = item.id === chip ? ' is-active' : '';
            const pressed = item.id === chip ? 'true' : 'false';
            return `<button type="button" class="product-chip${active}" aria-pressed="${pressed}" data-chip="${item.id}">${escapeHtml(item.label)}</button>`;
          })
          .join('')}
      </div>
      <button type="button" class="product-add">+ Add product</button>
    </div>
    <div class="product-table-wrap">
      <table class="product-table">
        <thead>
          <tr>
            <th scope="col">Product</th>
            <th scope="col">Type</th>
            <th scope="col">Size, mm</th>
            <th scope="col">3D</th>
            <th scope="col">Price</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    </div>
    <p class="product-sample">Sample data. Click a row to open its card.</p>
  `;
}
