import { Rail, Sidebar } from './Sidebar.js';
import { Topbar, bindTopbar } from './Topbar.js';

export function renderAppShell(container, { user, page, breadcrumb, content, onLogout, icons }) {
  if (page === 'projects') {
    container.innerHTML = `
      <div class="app-shell app-shell-rail">
        ${Rail({ page })}
        <div class="shell-main">
          <main class="page-main projects-main">
            ${content}
          </main>
        </div>
      </div>
    `;
    return () => {};
  }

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
