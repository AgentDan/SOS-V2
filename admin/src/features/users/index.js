export const id = 'users';
export const title = 'Users';
export const icon = '';
export const roles = ['dev'];
export { routes } from './routes.js';

export async function loadPage() {
  return import('./pages/UsersPage.js');
}

export { renderAdmin } from './pages/UsersPage.js';
