import { escapeHtml } from '../../shared/lib/escapeHtml.js';
import { sections } from '../sections.js';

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

export function Sidebar({ user, page, icons = {} }) {
  let lastGroup = undefined;
  const links = sections
    .map((section) => {
      const groupHtml =
        section.group && section.group !== lastGroup
          ? `<p class="nav-group">${escapeHtml(section.group)}</p>`
          : '';
      lastGroup = section.group;
      const current = page === section.id ? ' aria-current="page"' : '';
      const active = page === section.id ? ' is-active' : '';
      return `${groupHtml}<a class="nav-link${active}" href="${section.path}"${current}>
            ${icons[section.id] || ''}
            <span>${escapeHtml(section.title)}</span>
          </a>`;
    })
    .join('');

  return `
      <aside class="sidebar">
        <div class="sidebar-brand">
          <span class="logo-mark" aria-hidden="true">S</span>
          <div class="sidebar-brand-text">
            <span class="logo-word">SOS</span>
            <span class="sidebar-admin">admin</span>
          </div>
        </div>
        <nav class="sidebar-nav" aria-label="Admin">
          ${links}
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
  `;
}
