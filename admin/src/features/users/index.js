export const id = 'users';
export const title = 'Users';
export const icon = `
  <svg class="nav-icon" viewBox="0 0 20 20" aria-hidden="true" focusable="false">
    <circle cx="7.2" cy="7" r="2.3" fill="none" stroke="currentColor" stroke-width="1.6"/>
    <path d="M3.4 15.2c.4-2.2 1.9-3.4 3.8-3.4s3.4 1.2 3.8 3.4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
    <circle cx="13.2" cy="7.4" r="1.8" fill="none" stroke="currentColor" stroke-width="1.6"/>
    <path d="M12.2 11.9c1.5.2 2.7 1.3 3.1 3.1" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
  </svg>
`;
export const roles = ['dev', 'admin'];
export { routes } from './routes.js';

export async function loadPage() {
  return import('./pages/UsersPage.jsx').then((mod) => ({ ...mod, Page: mod.UsersPage }));
}
