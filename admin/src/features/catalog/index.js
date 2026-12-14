export const id = 'catalog';
export const title = 'Catalog';
export const icon = `
  <svg class="nav-icon" viewBox="0 0 20 20" aria-hidden="true" focusable="false">
    <path d="M10 2.8 16.4 6.2v7.6L10 17.2 3.6 13.8V6.2L10 2.8Z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>
    <path d="M10 17.2V10M3.6 6.2 10 10l6.4-3.8" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>
  </svg>
`;
export const roles = ['dev', 'admin'];
export { routes } from './routes.js';

export async function loadPage() {
  return import('./pages/CatalogPage.jsx').then((mod) => ({ ...mod, Page: mod.CatalogPage }));
}
