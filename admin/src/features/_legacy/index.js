export const id = '_legacy';
export const title = 'Legacy';
export const icon = '';
export const roles = [];
export { CLIENT_DENIED_MESSAGE, renderDenied } from './pages/DeniedPage.js';

export async function loadPage() {
  return import('./pages/DeniedPage.js');
}
