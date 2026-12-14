import { escapeHtml } from '../../../shared/lib/escapeHtml.js';
import { useProjects } from '../hooks/useProjects.js';
import { useProject } from '../hooks/useProject.js';
import { useProducts } from '../hooks/useProducts.js';
import { projectIdFromHash, projectNameError, selectProject } from '../model/project.js';
import { renderCatalogTabs } from '../components/CatalogTabs.js';
import { renderDeleteProjectDialog } from '../components/DeleteProjectDialog.js';
import { renderNewProjectDialog } from '../components/NewProjectDialog.js';
import { renderProductCard } from '../components/ProductCard.js';
import { renderProductsTable } from '../components/ProductsTable.js';
import { renderProjectHeader } from '../components/ProjectHeader.js';
import '../projects.css';

function roleLabel(role) {
  if (role === 'dev') return 'Dev';
  if (role === 'admin') return 'Admin';
  if (role === 'client') return 'Client';
  return role || '';
}

function accountLetter(login) {
  return String(login || '?').trim().slice(0, 1).toUpperCase() || '?';
}

export function mountProjectWorkspace(container, { user, onLogout, usersPath = '' } = {}) {
  const api = useProjects();
  let alive = true;
  const state = {
    loading: true,
    error: '',
    projects: [],
    currentId: null,
    mainTab: 'catalog',
    section: 'products',
    query: '',
    chip: 'all',
    selectedProductId: null,
    depth: '',
    switcherOpen: false,
    switcherQuery: '',
    accountOpen: false,
    notice: '',
    renaming: false,
    renameValue: '',
    renameError: '',
    dialog: null,
    newName: '',
    newMode: 'empty',
    copyFromId: '',
    newError: '',
    deleteText: '',
    focus: null,
    caret: null,
  };

  function current() {
    return useProject(state.projects, state.currentId);
  }

  function writeHash(id) {
    const next = id ? `#/projects/${encodeURIComponent(id)}` : '#/projects';
    if (location.hash !== next) {
      history.replaceState(null, '', `${location.pathname}${location.search}${next}`);
    }
  }

  function restoreFocus() {
    if (!state.focus) return;
    const el = container.querySelector(`[data-focus="${state.focus}"], #${CSS.escape(state.focus)}`);
    state.focus = null;
    if (!el) return;
    el.focus();
    if (state.caret != null && el.setSelectionRange) {
      const point = Math.min(state.caret, el.value.length);
      el.setSelectionRange(point, point);
    }
    state.caret = null;
  }

  function renderAccount() {
    const menu = state.accountOpen
      ? `
        <div class="account-menu" role="menu">
          <button type="button" role="menuitem" data-account="users">Users and rights</button>
          <button type="button" role="menuitem" data-account="settings">Settings</button>
          <button type="button" role="menuitem" data-account="versions">Versions and log</button>
          <button type="button" role="menuitem" data-account="links">Link map</button>
          <button type="button" role="menuitem" data-account="logout">Log out</button>
        </div>
      `
      : '';
    return `
      <div class="account">
        <button type="button" class="account-chip" data-account-toggle aria-expanded="${state.accountOpen}" aria-haspopup="menu">
          <span class="account-letter" aria-hidden="true">${escapeHtml(accountLetter(user?.login))}</span>
          <span>${escapeHtml(user?.login || '')}</span>
          <span class="account-role">${escapeHtml(roleLabel(user?.role))}</span>
          <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>
        </button>
        ${menu}
      </div>
    `;
  }

  function renderCatalog(project) {
    const tabs = renderCatalogTabs({ counts: project.counts, section: state.section });
    if (state.section !== 'products') {
      return `${tabs}<p class="project-stub">Not built yet</p>`;
    }
    const products = useProducts(project, { query: state.query, chip: state.chip });
    const selected = project.products.find((product) => product.id === state.selectedProductId) || null;
    const card = selected ? renderProductCard({ product: selected, depth: state.depth }) : '';
    return `
      ${tabs}
      <div class="catalog-layout${card ? ' has-card' : ''}">
        <div>${renderProductsTable({ project, products, query: state.query, chip: state.chip, selectedId: state.selectedProductId })}</div>
        ${card}
      </div>
    `;
  }

  function renderBody() {
    if (state.loading) return '<p class="project-status" role="status">Loading…</p>';
    if (state.error) {
      return `
        <div class="project-error" role="alert">
          <p>${escapeHtml(state.error)}</p>
          <button type="button" data-retry>Try again</button>
        </div>
      `;
    }
    const project = current();
    if (!project) {
      return `
        <section class="project-empty">
          <h2>No projects yet</h2>
          <button type="button" class="product-add" data-new-project>+ New project</button>
        </section>
      `;
    }
    const workspace =
      state.mainTab === 'catalog'
        ? renderCatalog(project)
        : '<p class="project-stub">Not built yet</p>';
    const notice = state.notice ? `<p class="project-notice" role="status">${escapeHtml(state.notice)}</p>` : '';
    return `
      ${renderProjectHeader({
        project,
        projects: state.projects,
        renaming: state.renaming,
        renameValue: state.renameValue,
        renameError: state.renameError,
        switcherOpen: state.switcherOpen,
        switcherQuery: state.switcherQuery,
      })}
      <div class="project-tabs" role="tablist" aria-label="Project">
        ${['catalog', 'dialogue', 'placement']
          .map((tab) => {
            const label = tab === 'catalog' ? 'Catalog' : tab === 'dialogue' ? 'Dialogue' : 'Placement';
            const active = state.mainTab === tab ? ' is-active' : '';
            return `<button type="button" class="project-tab${active}" role="tab" aria-selected="${state.mainTab === tab}" data-main-tab="${tab}">${label}</button>`;
          })
          .join('')}
      </div>
      ${notice}
      ${workspace}
    `;
  }

  function renderDialog() {
    const project = current();
    if (state.dialog === 'new') {
      return renderNewProjectDialog({
        projects: state.projects,
        name: state.newName,
        mode: state.newMode,
        copyFromId: state.copyFromId || state.projects.find((item) => item.id !== state.currentId)?.id || state.projects[0]?.id || '',
        error: state.newError,
      });
    }
    if (state.dialog === 'delete' && project) {
      return renderDeleteProjectDialog({ project, typed: state.deleteText });
    }
    return '';
  }

  function render() {
    container.innerHTML = `
      <div class="projects-workspace">
        <header class="projects-top">
          <h1>Projects</h1>
          ${renderAccount()}
        </header>
        ${renderBody()}
        ${renderDialog()}
      </div>
    `;
    restoreFocus();
  }

  async function load() {
    state.loading = true;
    state.error = '';
    render();
    try {
      const data = await api.load();
      state.projects = data.projects;
      const requested = projectIdFromHash(location.hash);
      state.currentId = selectProject(state.projects, requested, data.currentId);
      if (state.currentId) {
        await api.remember(state.currentId);
        writeHash(state.currentId);
      }
      state.loading = false;
    } catch (err) {
      state.loading = false;
      state.error = err.message || 'Could not load projects';
    }
    if (alive) render();
  }

  function openProduct(id) {
    const project = current();
    const product = project?.products.find((item) => item.id === id);
    if (!product) return;
    state.selectedProductId = id;
    state.depth = String(product.depthMm ?? '');
    state.section = 'products';
    state.mainTab = 'catalog';
  }

  container.addEventListener('click', (event) => {
    const target = event.target.closest('button, [data-product-id], label');
    if (event.target.closest('[data-close-dialog]') && event.target === event.target.closest('[data-close-dialog]')) {
      state.dialog = null;
      state.newError = '';
      render();
      return;
    }
    if (!target) return;

    if (target.dataset.accountToggle != null) {
      state.accountOpen = !state.accountOpen;
      state.switcherOpen = false;
      render();
      return;
    }
    if (target.dataset.account) {
      const action = target.dataset.account;
      state.accountOpen = false;
      if (action === 'logout') {
        onLogout();
        return;
      }
      if (action === 'users' && usersPath) {
        location.hash = usersPath;
        return;
      }
      state.notice = 'Not built yet';
      render();
      return;
    }
    if (target.dataset.openSwitcher != null) {
      state.switcherOpen = !state.switcherOpen;
      state.accountOpen = false;
      render();
      return;
    }
    if (target.dataset.switchProject) {
      const id = target.dataset.switchProject;
      state.currentId = id;
      state.switcherOpen = false;
      state.selectedProductId = null;
      state.notice = '';
      api.remember(id);
      writeHash(id);
      render();
      return;
    }
    if (target.dataset.newProject != null) {
      state.dialog = 'new';
      state.newName = '';
      state.newMode = 'empty';
      state.newError = '';
      state.copyFromId = state.projects.find((item) => item.id !== state.currentId)?.id || '';
      state.focus = 'new';
      state.switcherOpen = false;
      render();
      return;
    }
    if (target.dataset.rename != null && current()) {
      state.renaming = true;
      state.renameValue = current().name;
      state.renameError = '';
      state.focus = 'rename';
      state.switcherOpen = false;
      render();
      return;
    }
    if (target.dataset.renameCancel != null) {
      state.renaming = false;
      state.renameError = '';
      render();
      return;
    }
    if (target.dataset.deleteProject != null) {
      state.dialog = 'delete';
      state.deleteText = '';
      state.focus = 'delete';
      render();
      return;
    }
    if (target.dataset.createProject != null) {
      submitNew();
      return;
    }
    if (target.dataset.confirmDelete != null) {
      submitDelete();
      return;
    }
    if (target.dataset.mainTab) {
      state.mainTab = target.dataset.mainTab;
      state.notice = '';
      if (state.mainTab !== 'catalog') state.selectedProductId = null;
      render();
      return;
    }
    if (target.dataset.catalogSection) {
      state.section = target.dataset.catalogSection;
      state.notice = '';
      if (state.section !== 'products') state.selectedProductId = null;
      render();
      return;
    }
    if (target.dataset.chip) {
      state.chip = target.dataset.chip;
      render();
      return;
    }
    if (target.dataset.closeCard != null) {
      state.selectedProductId = null;
      render();
      return;
    }
    if (target.dataset.saveProduct != null) {
      saveProduct();
      return;
    }
    if (target.dataset.retry != null) {
      load();
      return;
    }
    if (target.dataset.productId) {
      openProduct(target.dataset.productId);
      render();
    }
  });

  container.addEventListener('input', (event) => {
    const field = event.target;
    state.caret = field.selectionStart;
    if (field.id === 'product-search') state.query = field.value;
    else if (field.id === 'rename-name') state.renameValue = field.value;
    else if (field.id === 'new-project-name') state.newName = field.value;
    else if (field.id === 'delete-confirm') state.deleteText = field.value;
    else if (field.id === 'product-depth') state.depth = field.value;
    else if (field.id === 'project-find') state.switcherQuery = field.value;
    else return;
    state.focus = field.id;
    render();
  });

  container.addEventListener('change', (event) => {
    if (event.target.name === 'start-from') {
      state.newMode = event.target.value === 'copy' ? 'copy' : 'empty';
      if (!state.copyFromId) {
        state.copyFromId = state.projects.find((item) => item.id !== state.currentId)?.id || '';
      }
      render();
    }
    if (event.target.id === 'copy-from') state.copyFromId = event.target.value;
  });

  container.addEventListener('submit', (event) => {
    if (event.target.matches('[data-rename-form]')) {
      event.preventDefault();
      submitRename();
    }
  });

  container.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && event.target.matches('[data-product-id]')) {
      openProduct(event.target.dataset.productId);
      render();
    }
  });

  function onKey(event) {
    if (event.key !== 'Escape') return;
    if (state.dialog) {
      state.dialog = null;
      render();
      return;
    }
    if (state.renaming) {
      state.renaming = false;
      state.renameError = '';
      render();
      return;
    }
    if (state.switcherOpen || state.accountOpen) {
      state.switcherOpen = false;
      state.accountOpen = false;
      render();
    }
  }

  function onDocClick(event) {
    if (container.contains(event.target)) return;
    if (!state.switcherOpen && !state.accountOpen) return;
    state.switcherOpen = false;
    state.accountOpen = false;
    render();
  }

  async function submitRename() {
    const project = current();
    if (!project) return;
    const error = projectNameError(state.renameValue, state.projects, project.id);
    if (error) {
      state.renameError = error;
      state.focus = 'rename';
      render();
      return;
    }
    try {
      await api.rename(project.id, state.renameValue);
      const data = await api.load();
      state.projects = data.projects;
      state.renaming = false;
      state.renameError = '';
    } catch (err) {
      state.renameError = err.message;
    }
    render();
  }

  async function submitNew() {
    const error = projectNameError(state.newName, state.projects);
    if (error) {
      state.newError = error;
      state.focus = 'new';
      render();
      return;
    }
    if (state.newMode === 'copy' && !state.copyFromId) {
      state.newError = 'Choose a project to copy';
      render();
      return;
    }
    try {
      const created = await api.create({
        name: state.newName,
        copyFromId: state.newMode === 'copy' ? state.copyFromId : null,
      });
      const data = await api.load();
      state.projects = data.projects;
      state.currentId = created.id;
      state.dialog = null;
      state.selectedProductId = null;
      state.mainTab = 'catalog';
      state.section = 'products';
      writeHash(created.id);
    } catch (err) {
      state.newError = err.message;
    }
    render();
  }

  async function submitDelete() {
    const project = current();
    if (!project || state.deleteText !== project.name) return;
    try {
      const result = await api.remove(project.id);
      state.projects = result.projects;
      state.currentId = result.currentId;
      state.dialog = null;
      state.deleteText = '';
      state.selectedProductId = null;
      writeHash(result.currentId);
    } catch (err) {
      state.error = err.message;
    }
    render();
  }

  async function saveProduct() {
    const project = current();
    if (!project || !state.selectedProductId) return;
    try {
      await api.saveProduct(project.id, state.selectedProductId, { depthMm: state.depth });
      const data = await api.load();
      state.projects = data.projects;
      const product = useProject(state.projects, project.id)?.products.find((item) => item.id === state.selectedProductId);
      if (product) state.depth = String(product.depthMm);
    } catch (err) {
      state.notice = err.message;
    }
    render();
  }

  window.addEventListener('keydown', onKey);
  document.addEventListener('click', onDocClick);
  load();

  return () => {
    alive = false;
    window.removeEventListener('keydown', onKey);
    document.removeEventListener('click', onDocClick);
  };
}
