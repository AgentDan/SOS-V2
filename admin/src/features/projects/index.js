export const id = 'projects';
export const title = 'Projects';
export const icon = `
  <svg class="nav-icon" viewBox="0 0 20 20" aria-hidden="true" focusable="false">
    <path d="M3.5 6.2h4.1l1.3 1.6H16.5v7.4H3.5V6.2Z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>
    <path d="M3.5 6.2V4.8h4l1.2 1.4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>
  </svg>
`;
export const roles = ['dev', 'admin'];
export { routes } from './routes.js';

export async function loadPage() {
  return import('./pages/ProjectWorkspacePage.jsx').then((mod) => ({
    ...mod,
    Page: mod.ProjectWorkspacePage,
  }));
}
