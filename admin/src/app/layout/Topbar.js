import { escapeHtml } from '../../shared/lib/escapeHtml.js';
import { usePendingChanges } from '../../shared/publish/usePendingChanges.js';

export function Topbar({ breadcrumb }) {
  return `
        <header class="topbar">
          <p class="breadcrumb">${escapeHtml(breadcrumb)}</p>
          <div class="topbar-actions">
            <label class="search-field" for="admin-search">
              <span>Search</span>
              <input id="admin-search" type="search" placeholder="Search: products, questions, needs, screens" autocomplete="off" />
              <kbd>Ctrl K</kbd>
            </label>
            <button type="button" class="button-unpublished"><span class="unpublished-dot" aria-hidden="true"></span>Unpublished</button>
          </div>
        </header>
  `;
}

export async function bindTopbar(container) {
  const search = container.querySelector('#admin-search');
  const onKey = (event) => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      search.focus();
    }
  };
  window.addEventListener('keydown', onKey);

  const button = container.querySelector('.button-unpublished');
  const { count } = await usePendingChanges();
  if (button) {
    button.innerHTML =
      count > 0
        ? `<span class="unpublished-dot" aria-hidden="true"></span>Unpublished: ${count}`
        : `<span class="unpublished-dot" aria-hidden="true"></span>Unpublished`;
  }

  return () => window.removeEventListener('keydown', onKey);
}
