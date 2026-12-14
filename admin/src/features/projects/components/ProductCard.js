import { escapeHtml } from '../../../shared/lib/escapeHtml.js';

function zoneSvg(product) {
  const title = escapeHtml(product.name);
  const zone = escapeHtml(`use zone ${product.depthMm} mm`);
  return `
    <svg class="zone-svg" viewBox="0 0 280 168" role="img" aria-label="Use zone">
      <rect x="48" y="16" width="184" height="70" rx="6" fill="#d5ddd4" stroke="#8ea090" />
      <text x="140" y="56" text-anchor="middle" font-size="13" fill="#1e1f22">${title}</text>
      <rect x="48" y="86" width="184" height="52" rx="4" fill="#f3e6d4" stroke="#c8481e" stroke-dasharray="5 4" />
      <text x="140" y="116" text-anchor="middle" font-size="12" fill="#6b665c">${zone}</text>
    </svg>
  `;
}

export function renderProductCard({ product, depth }) {
  return `
    <aside class="product-card">
      <div class="product-card-head">
        <div>
          <h2>${escapeHtml(product.sku)}</h2>
          <p>${escapeHtml(product.name)} · type "${escapeHtml(product.type)}"</p>
        </div>
        <button type="button" class="product-card-close" data-close-card aria-label="Close product">×</button>
      </div>
      <h3>Use zone</h3>
      <p class="product-card-copy">Free space in front of the item. If another item enters it, the client gets an overlap question.</p>
      ${zoneSvg(product)}
      <label class="project-field" for="product-depth">Depth forward, mm
        <input id="product-depth" inputmode="numeric" value="${escapeHtml(depth)}" />
      </label>
      <div class="product-card-actions">
        <button type="button" class="project-save" data-save-product>Save</button>
        <button type="button" class="project-cancel" data-close-card>Close</button>
      </div>
    </aside>
  `;
}
