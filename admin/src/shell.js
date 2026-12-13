import { SAMPLE_HOME } from './sample-home.js';

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function roleLabel(role) {
  if (role === 'dev') return 'Dev';
  if (role === 'admin') return 'Admin';
  if (role === 'client') return 'Client';
  return role || '';
}

function initials(login) {
  const text = String(login || '?').trim();
  return escapeHtml(text.slice(0, 1).toUpperCase() || '?');
}

const homeIcon = `
  <svg class="nav-icon" viewBox="0 0 20 20" aria-hidden="true" focusable="false">
    <path d="M3.5 9.2 10 3.8l6.5 5.4V16a1 1 0 0 1-1 1h-3.6v-4.2H8.1V17H4.5a1 1 0 0 1-1-1V9.2Z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>
  </svg>
`;

const catalogIcon = `
  <svg class="nav-icon" viewBox="0 0 20 20" aria-hidden="true" focusable="false">
    <path d="M10 2.8 16.4 6.2v7.6L10 17.2 3.6 13.8V6.2L10 2.8Z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>
    <path d="M10 17.2V10M3.6 6.2 10 10l6.4-3.8" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>
  </svg>
`;

export function renderShell(container, { user, page, breadcrumb, content, onLogout }) {
  const homeCurrent = page === 'home' ? ' aria-current="page"' : '';
  const catalogCurrent = page === 'catalog' ? ' aria-current="page"' : '';

  container.innerHTML = `
    <div class="app-shell">
      <aside class="sidebar">
        <div class="sidebar-brand">
          <span class="logo-mark" aria-hidden="true">S</span>
          <div class="sidebar-brand-text">
            <span class="logo-word">SOS</span>
            <span class="sidebar-admin">admin</span>
          </div>
        </div>
        <nav class="sidebar-nav" aria-label="Admin">
          <a class="nav-link${page === 'home' ? ' is-active' : ''}" href="#/home"${homeCurrent}>
            ${homeIcon}
            <span>Home</span>
          </a>
          <p class="nav-group">Shop</p>
          <a class="nav-link${page === 'catalog' ? ' is-active' : ''}" href="#/catalog"${catalogCurrent}>
            ${catalogIcon}
            <span>Catalog</span>
          </a>
        </nav>
        <div class="sidebar-user">
          <div class="user-card">
            <span class="user-avatar" aria-hidden="true">${initials(user?.login)}</span>
            <div class="user-meta">
              <span class="user-login">${escapeHtml(user?.login || '')}</span>
              <span class="role-pill role-${escapeHtml(user?.role || '')}">${escapeHtml(roleLabel(user?.role))}</span>
            </div>
            <button type="button" class="button-logout" id="admin-logout">Log out</button>
          </div>
        </div>
      </aside>
      <div class="shell-main">
        <header class="topbar">
          <p class="breadcrumb">${escapeHtml(breadcrumb)}</p>
          <div class="topbar-actions">
            <label class="search-field" for="admin-search">
              <span>Search</span>
              <input id="admin-search" type="search" placeholder="Search: products, questions, needs, screens" autocomplete="off" />
              <kbd>Ctrl K</kbd>
            </label>
            <button type="button" class="button-unpublished"><span class="unpublished-dot" aria-hidden="true"></span>Unpublished: ${SAMPLE_HOME.unpublishedCount}</button>
          </div>
        </header>
        <main class="page-main">
          ${content}
        </main>
      </div>
    </div>
  `;

  container.querySelector('#admin-logout').addEventListener('click', () => onLogout());

  const search = container.querySelector('#admin-search');
  const onKey = (event) => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      search.focus();
    }
  };
  window.addEventListener('keydown', onKey);
  return () => window.removeEventListener('keydown', onKey);
}
