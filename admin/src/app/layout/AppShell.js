import { Sidebar } from './Sidebar.js';
import { Topbar, bindTopbar } from './Topbar.js';

export function renderAppShell(container, { user, page, breadcrumb, content, onLogout, icons }) {
  container.innerHTML = `
    <div class="app-shell">
      ${Sidebar({ user, page, icons })}
      <div class="shell-main">
        ${Topbar({ breadcrumb })}
        <main class="page-main">
          ${content}
        </main>
      </div>
    </div>
  `;

  container.querySelector('#admin-logout').addEventListener('click', () => onLogout());
  return bindTopbar(container);
}
