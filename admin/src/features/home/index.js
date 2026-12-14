export const id = 'home';
export const title = 'Home';
export const icon = `
  <svg class="nav-icon" viewBox="0 0 20 20" aria-hidden="true" focusable="false">
    <path d="M3.5 9.2 10 3.8l6.5 5.4V16a1 1 0 0 1-1 1h-3.6v-4.2H8.1V17H4.5a1 1 0 0 1-1-1V9.2Z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>
  </svg>
`;
export const roles = ['dev', 'admin'];
export { routes } from './routes.js';
export async function loadPage() {
  return import('./pages/HomePage.jsx').then((mod) => ({ ...mod, Page: mod.HomePage }));
}
