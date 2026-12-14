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

export function Rail({ page }) {
  const items = sections.filter((section) => section.id === 'projects');
  const links = items
    .map((section) => {
      const active = page === section.id ? ' is-active' : '';
      const current = page === section.id ? ' aria-current="page"' : '';
      return `<a class="rail-link${active}" href="${section.path}"${current}>
        <svg class="nav-icon" viewBox="0 0 20 20" aria-hidden="true">
          <path d="M3.2 6.2h4l1.2 1.5h8.2v7.2H3.2V6.2Z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>
          <path d="M3.2 6.2V4.8h3.8l1.2 1.4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>
        </svg>
        <span>${escapeHtml(section.title)}</span>
      </a>`;
    })
    .join('');
  return `
    <aside class="rail">
      <div class="rail-logo">
        <span class="logo-mark" aria-hidden="true">S</span>
        <span class="rail-word">SOS</span>
      </div>
      <nav class="rail-nav" aria-label="Admin">${links}</nav>
    </aside>
  `;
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
      const href = section.id === 'catalog' ? '?tab=products#/catalog' : section.path;
      return `${groupHtml}<a class="nav-link${active}" href="${href}"${current}>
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
