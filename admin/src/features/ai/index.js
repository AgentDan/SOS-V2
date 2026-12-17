export const id = 'ai';
export const title = 'AI';
export const icon = `
  <svg class="nav-icon" viewBox="0 0 20 20" aria-hidden="true" focusable="false">
    <path d="M11 2.8 6.4 10.2h3.2L8.6 17.2 14.4 9.2h-3.3L11 2.8Z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>
  </svg>
`;
export const roles = ['dev', 'admin'];
export { routes } from './routes.js';

export async function loadPage() {
  return import('./pages/AiPage.jsx').then((mod) => ({ ...mod, Page: mod.AiPage }));
}
