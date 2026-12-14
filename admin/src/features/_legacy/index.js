export const id = '_legacy';
export const title = 'Legacy';
export const icon = '';
export const roles = [];
export { CLIENT_DENIED_MESSAGE, DeniedPage } from './pages/DeniedPage.jsx';

export async function loadPage() {
  return import('./pages/DeniedPage.jsx');
}
