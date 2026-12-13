import { renderShell } from './shell.js';

export function renderCatalog(container, { user, onLogout }) {
  return renderShell(container, {
    user,
    page: 'catalog',
    breadcrumb: 'Shop / Catalog',
    content: '<p class="catalog-placeholder">Catalog — coming soon</p>',
    onLogout,
  });
}
