import { escapeHtml } from '../../../shared/lib/escapeHtml.js';
import {
  filterUsers,
  formatCreated,
  formatLastLogin,
  isSelf,
  isUserActive,
  typeCounts,
  typeLabel,
  userType,
} from '../model.js';

function pill(type) {
  const value = userType({ type });
  return `<span class="role-pill role-${escapeHtml(value)}">${escapeHtml(typeLabel(value))}</span>`;
}

function projectLabel(user, projects) {
  if (userType(user) !== 'client') return '—';
  if (!user.projectId) return 'No project';
  const project = (projects || []).find((item) => item.id === user.projectId);
  return project ? project.name : 'No project';
}

export function renderUsersList({ users, query, filter, selectedId, actor, loading, projects }) {
  if (loading) {
    return `
      <div class="users-card" aria-busy="true" aria-live="polite">
        <p class="users-loading">Loading users…</p>
        <div class="users-skeleton" aria-hidden="true">
          <span></span><span></span><span></span><span></span>
        </div>
      </div>
    `;
  }

  const counts = typeCounts(users);
  const visible = filterUsers(users, { query, type: filter });
  const chips = [
    ['all', 'All', counts.all],
    ['dev', 'Dev', counts.dev],
    ['admin', 'Admin', counts.admin],
    ['client', 'Client', counts.client],
  ]
    .map(([id, label, count]) => {
      const pressed = filter === id ? 'true' : 'false';
      const active = filter === id ? ' is-active' : '';
      return `<button type="button" class="users-chip${active}" data-filter="${id}" aria-pressed="${pressed}">${label} · ${count}</button>`;
    })
    .join('');

  const rows = visible
    .map((user) => {
      const selected = user.id === selectedId ? ' is-selected' : '';
      const you = isSelf(actor, user) ? ' <span class="users-you">(you)</span>' : '';
      const active = isUserActive(user);
      const status = active ? 'Active' : 'Disabled';
      const statusClass = active ? 'is-active' : 'is-disabled';
      return `
        <tr class="users-row${selected}" data-user-id="${escapeHtml(user.id)}">
          <td>
            <button type="button" class="users-login-button" data-open-user="${escapeHtml(user.id)}">
              ${escapeHtml(user.login)}${you}
            </button>
          </td>
          <td>${pill(userType(user))}</td>
          <td>${escapeHtml(projectLabel(user, projects))}</td>
          <td><span class="users-status ${statusClass}"><span class="users-status-dot" aria-hidden="true"></span>${status}</span></td>
          <td>${escapeHtml(formatLastLogin(user.lastLoginAt))}</td>
          <td>${escapeHtml(formatCreated(user.createdAt))}</td>
        </tr>
      `;
    })
    .join('');

  const empty = visible.length
    ? ''
    : `<div class="users-empty">
        <p>No users match</p>
        <button type="button" class="users-link" data-clear-search>Clear search</button>
      </div>`;

  return `
    <div class="users-card">
      <div class="users-toolbar">
        <label class="users-search" for="users-search">
          <span>Search by login</span>
          <input id="users-search" type="search" value="${escapeHtml(query)}" autocomplete="off" />
        </label>
        <div class="users-chips" role="group" aria-label="Filter by type">
          ${chips}
        </div>
      </div>
      ${
        visible.length
          ? `<div class="users-table-wrap">
              <table class="users-table">
                <thead>
                  <tr>
                    <th scope="col">Login</th>
                    <th scope="col">Type</th>
                    <th scope="col">Project</th>
                    <th scope="col">Status</th>
                    <th scope="col">Last login</th>
                    <th scope="col">Created</th>
                  </tr>
                </thead>
                <tbody>${rows}</tbody>
              </table>
            </div>
            <p class="users-count">${visible.length} users</p>`
          : empty
      }
    </div>
  `;
}
