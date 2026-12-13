import { SAMPLE_HOME } from './sample-home.js';
import { renderShell } from './shell.js';

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function rowsHtml(rows) {
  return rows
    .map(
      (row) => `
        <li class="sample-row">
          <span class="sample-title">${escapeHtml(row.title)}</span>
          <span class="sample-meta">${escapeHtml(row.meta)}</span>
        </li>
      `,
    )
    .join('');
}

export function renderHome(container, { user, onLogout }) {
  const tiles = SAMPLE_HOME.tiles
    .map(
      (tile) => `
        <article class="stat-tile">
          <p class="stat-label">${escapeHtml(tile.label)}</p>
          <p class="stat-value">${escapeHtml(tile.value)}</p>
        </article>
      `,
    )
    .join('');

  const content = `
    <h1>Home</h1>
    <p class="page-lead">${escapeHtml(SAMPLE_HOME.explanation)}</p>
    <section class="stat-row" aria-label="Catalog totals">
      ${tiles}
    </section>
    <section class="home-cards">
      <article class="info-card">
        <h2>Awaiting publication</h2>
        <ul class="sample-list">
          ${rowsHtml(SAMPLE_HOME.awaitingPublication)}
        </ul>
      </article>
      <article class="info-card">
        <h2>Data gaps</h2>
        <ul class="sample-list">
          ${rowsHtml(SAMPLE_HOME.dataGaps)}
        </ul>
      </article>
    </section>
  `;

  return renderShell(container, {
    user,
    page: 'home',
    breadcrumb: 'Home',
    content,
    onLogout,
  });
}
