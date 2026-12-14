export const id = 'login';
export const title = 'Log in';
export const icon = '';
export const roles = [];
export { routes } from './routes.js';

export async function loadPage() {
  return import('./pages/LoginPage.jsx');
}
