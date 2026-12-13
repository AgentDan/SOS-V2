import { getUser, setUser } from '../../../shared/lib/session.js';
import { escapeHtml } from '../../../shared/lib/escapeHtml.js';
import { useUsers } from '../hooks.js';
import { deleteBlock, deleteConfirmEnabled, generatePassword, userType } from '../model.js';
import { renderUsersList } from '../components/UsersList.js';
import { renderBlockedDialog, renderDeleteDialog } from '../components/DeleteDialog.js';
import { renderEditPanel, renderEmptyPanel, renderNewUserPanel } from '../components/UserPanel.js';
import '../users.css';

function fieldFromError(err) {
  return err?.data?.field || '';
}

export function mountUsers(container) {
  const usersApi = useUsers();
  const actor = getUser() || { login: '', role: '' };

  const state = {
    users: [],
    loading: true,
    error: null,
    query: '',
    filter: 'all',
    selectedId: null,
    mode: 'none',
    errors: {},
    created: null,
    projects: [],
    draft: { login: '', password: '', type: 'client', projectId: '', savedPassword: '' },
    dialog: null,
    confirmText: '',
    dialogError: '',
    notice: '',
    searchFocus: false,
    searchCaret: 0,
  };

  let lastFocus = null;

  function selectedUser() {
    return state.users.find((user) => user.id === state.selectedId) || null;
  }

  function render() {
    const panel =
      state.mode === 'new'
        ? renderNewUserPanel({
            actor,
            draft: state.draft,
            errors: state.errors,
            created: state.created,
            projects: state.projects,
          })
        : state.mode === 'edit' && selectedUser()
          ? renderEditPanel({
              actor,
              user: selectedUser(),
              users: state.users,
              draft: state.draft,
              errors: state.errors,
              projects: state.projects,
            })
          : renderEmptyPanel();

    const dialog =
      state.dialog === 'delete' && selectedUser()
        ? renderDeleteDialog({
            user: selectedUser(),
            typed: state.confirmText,
            error: state.dialogError,
          })
        : state.dialog === 'blocked' && selectedUser()
          ? renderBlockedDialog({ user: selectedUser() })
          : '';

    container.innerHTML = `
      <div class="users-page">
        <div class="users-page-head">
          <div>
            <h1>Users</h1>
            <p class="users-lead">Register people, change their type or password, disable or delete them. Three types: Dev, Admin, Client. Nobody enters without logging in.</p>
          </div>
          <button type="button" class="users-new" data-new-user>+ New user</button>
        </div>
        <p class="users-status-live" role="status">${escapeHtml(state.notice)}</p>
        ${
          state.error
            ? `<div class="users-error" role="alert">
                <p>${escapeHtml(state.error)}</p>
                <button type="button" class="users-secondary" data-retry>Try again</button>
              </div>`
            : ''
        }
        <div class="users-layout">
          <div data-users-list>
            ${renderUsersList({
              users: state.users,
              query: state.query,
              filter: state.filter,
              selectedId: state.selectedId,
              actor,
              loading: state.loading,
              projects: state.projects,
            })}
          </div>
          <div data-users-panel>${state.loading ? '' : panel}</div>
        </div>
        ${dialog}
      </div>
    `;

    bind();

    if (state.searchFocus) {
      const search = container.querySelector('#users-search');
      if (search) {
        search.focus();
        const caret = Math.min(state.searchCaret, search.value.length);
        search.setSelectionRange(caret, caret);
      }
      state.searchFocus = false;
    }

    if (state.dialog) {
      const dialogEl = container.querySelector('.users-dialog');
      const focusTarget =
        dialogEl?.querySelector('#delete-confirm') ||
        dialogEl?.querySelector('button, input, select');
      focusTarget?.focus();
    }
  }

  function refreshListOnly() {
    const host = container.querySelector('[data-users-list]');
    if (!host) {
      render();
      return;
    }
    host.innerHTML = renderUsersList({
      users: state.users,
      query: state.query,
      filter: state.filter,
      selectedId: state.selectedId,
      actor,
      loading: state.loading,
      projects: state.projects,
    });
    bindList(host);
  }

  async function load() {
    state.loading = true;
    state.error = null;
    render();
    try {
      const [data, projectData] = await Promise.all([usersApi.list(), usersApi.projects()]);
      state.users = data?.users || [];
      state.projects = projectData?.projects || [];
      state.loading = false;
      if (state.selectedId && !state.users.some((user) => user.id === state.selectedId)) {
        state.selectedId = null;
        state.mode = state.mode === 'edit' ? 'none' : state.mode;
      }
      render();
    } catch (err) {
      state.loading = false;
      state.error = err.message || 'Could not load users';
      render();
    }
  }

  function openEdit(id) {
    const user = state.users.find((item) => item.id === id);
    if (!user) return;
    state.selectedId = id;
    state.mode = 'edit';
    state.created = null;
    state.errors = {};
    state.draft = {
      login: user.login,
      password: '',
      type: userType(user),
      projectId: user.projectId || '',
      savedPassword: '',
    };
    state.notice = '';
    render();
  }

  function closePanel() {
    state.mode = 'none';
    state.selectedId = null;
    state.created = null;
    state.errors = {};
    state.draft = { login: '', password: '', type: 'client', projectId: '', savedPassword: '' };
    render();
  }

  function applyServerError(err) {
    const field = fieldFromError(err);
    const message = err.message || 'The request could not be completed.';
    if (field) state.errors = { [field]: message };
    else if (/login is already taken/i.test(message)) state.errors = { login: message };
    else state.errors = { form: message };
  }

  async function createUser(form) {
    const login = form.login.value;
    const password = form.password.value;
    const type = form.querySelector('input[name="new-type"]:checked')?.value || 'client';
    const projectId = type === 'client' ? form.querySelector('#new-project')?.value || '' : '';
    state.draft = { ...state.draft, login, password, type, projectId };
    state.errors = {};
    try {
      await usersApi.create({ login, password, type, projectId: projectId || null });
      state.created = { login: login.trim(), password };
      state.notice = 'User created';
      const data = await usersApi.list();
      state.users = data?.users || [];
      render();
    } catch (err) {
      applyServerError(err);
      render();
      const invalid = container.querySelector('.is-invalid');
      invalid?.focus();
    }
  }

  async function saveUser() {
    const user = selectedUser();
    if (!user) return;
    const type = container.querySelector('#edit-type')?.value || userType(user);
    const password = container.querySelector('#edit-password')?.value || '';
    const projectId = type === 'client' ? container.querySelector('#edit-project')?.value || '' : '';
    state.draft = { ...state.draft, type, password, projectId, savedPassword: '' };
    state.errors = {};
    try {
      const body = {};
      if (type !== userType(user)) body.type = type;
      if ((user.projectId || '') !== projectId || type !== 'client') body.projectId = projectId || null;
      if (Object.keys(body).length) await usersApi.update(user.id, body);
      else if (!password) await usersApi.update(user.id, { type });
      if (password) {
        await usersApi.setPassword(user.id, password);
        state.draft.savedPassword = password;
        state.draft.password = '';
      }
      state.notice = 'Changes saved';
      const data = await usersApi.list();
      state.users = data?.users || [];
      if (user.login === actor.login) {
        try {
          const me = await usersApi.current();
          setUser(me);
        } catch {
          // Session may have ended after a password change.
        }
      }
      render();
    } catch (err) {
      applyServerError(err);
      render();
    }
  }

  async function toggleActive() {
    const user = selectedUser();
    if (!user) return;
    const nextActive = user.active === false;
    try {
      await usersApi.update(user.id, { active: nextActive });
      state.notice = nextActive ? 'User enabled' : 'User disabled';
      const data = await usersApi.list();
      state.users = data?.users || [];
      render();
    } catch (err) {
      applyServerError(err);
      render();
    }
  }

  async function confirmDelete() {
    const user = selectedUser();
    if (!user || !deleteConfirmEnabled(state.confirmText, user.login)) return;
    try {
      await usersApi.remove(user.id);
      state.dialog = null;
      state.confirmText = '';
      state.dialogError = '';
      state.notice = 'User deleted';
      state.mode = 'none';
      state.selectedId = null;
      const data = await usersApi.list();
      state.users = data?.users || [];
      render();
      lastFocus?.focus?.();
    } catch (err) {
      state.dialogError = err.message || 'Could not delete this user';
      render();
    }
  }

  function closeDialog() {
    state.dialog = null;
    state.confirmText = '';
    state.dialogError = '';
    render();
    lastFocus?.focus?.();
  }

  function bindList(root) {
    root.querySelector('#users-search')?.addEventListener('input', (event) => {
      state.query = event.target.value;
      state.searchFocus = true;
      state.searchCaret = event.target.selectionStart || 0;
      refreshListOnly();
      const search = container.querySelector('#users-search');
      if (search) {
        search.focus();
        const caret = Math.min(state.searchCaret, search.value.length);
        search.setSelectionRange(caret, caret);
      }
    });

    root.querySelectorAll('[data-filter]').forEach((button) => {
      button.addEventListener('click', () => {
        state.filter = button.dataset.filter;
        render();
      });
    });

    root.querySelector('[data-clear-search]')?.addEventListener('click', () => {
      state.query = '';
      state.filter = 'all';
      render();
      container.querySelector('#users-search')?.focus();
    });

    root.querySelectorAll('[data-open-user]').forEach((button) => {
      button.addEventListener('click', (event) => {
        event.stopPropagation();
        openEdit(button.dataset.openUser);
      });
    });

    root.querySelectorAll('.users-row').forEach((row) => {
      row.addEventListener('click', () => openEdit(row.dataset.userId));
    });
  }

  function bind() {
    bindList(container);

    container.querySelector('[data-new-user]')?.addEventListener('click', () => {
      state.mode = 'new';
      state.selectedId = null;
      state.created = null;
      state.errors = {};
      state.draft = { login: '', password: '', type: 'client', projectId: '', savedPassword: '' };
      state.notice = '';
      render();
      container.querySelector('#new-login')?.focus();
    });

    container.querySelector('[data-retry]')?.addEventListener('click', () => load());

    container.querySelectorAll('[data-close-panel]').forEach((button) => {
      button.addEventListener('click', () => closePanel());
    });

    container.querySelector('[data-close-created]')?.addEventListener('click', () => closePanel());

    container.querySelector('#new-user-form')?.addEventListener('submit', (event) => {
      event.preventDefault();
      createUser(event.currentTarget);
    });

    container.querySelectorAll('input[name="new-type"]').forEach((input) => {
      input.addEventListener('change', () => {
        state.draft.type = input.value;
        state.draft.login = container.querySelector('#new-login')?.value || '';
        state.draft.password = container.querySelector('#new-password')?.value || '';
        state.draft.projectId = container.querySelector('#new-project')?.value || state.draft.projectId || '';
        render();
      });
    });

    container.querySelectorAll('[data-generate]').forEach((button) => {
      button.addEventListener('click', () => {
        const password = generatePassword(14);
        if (button.dataset.generate === 'new') {
          state.draft.login = container.querySelector('#new-login')?.value || '';
          state.draft.password = password;
          state.draft.type =
            container.querySelector('input[name="new-type"]:checked')?.value || state.draft.type;
          state.draft.projectId = container.querySelector('#new-project')?.value || state.draft.projectId || '';
        } else {
          state.draft.password = password;
          state.draft.type = container.querySelector('#edit-type')?.value || state.draft.type;
          state.draft.projectId = container.querySelector('#edit-project')?.value || state.draft.projectId || '';
        }
        render();
        const field = container.querySelector(
          button.dataset.generate === 'new' ? '#new-password' : '#edit-password',
        );
        field?.focus();
      });
    });

    container.querySelector('#edit-type')?.addEventListener('change', (event) => {
      state.draft.type = event.target.value;
      state.draft.password = container.querySelector('#edit-password')?.value || '';
      state.draft.projectId = container.querySelector('#edit-project')?.value || state.draft.projectId || '';
      render();
    });

    container.querySelector('[data-save-user]')?.addEventListener('click', () => saveUser());
    container.querySelector('[data-toggle-active]')?.addEventListener('click', () => toggleActive());

    container.querySelector('[data-delete-user]')?.addEventListener('click', (event) => {
      const user = selectedUser();
      if (!user) return;
      lastFocus = event.currentTarget;
      const block = deleteBlock(actor, user, state.users);
      state.dialog = block.blocked ? 'blocked' : 'delete';
      state.confirmText = '';
      state.dialogError = '';
      render();
    });

    container.querySelector('[data-cancel-dialog]')?.addEventListener('click', () => closeDialog());
    container.querySelector('[data-dialog-backdrop]')?.addEventListener('click', (event) => {
      if (event.target === event.currentTarget) closeDialog();
    });

    const confirmInput = container.querySelector('#delete-confirm');
    confirmInput?.addEventListener('input', (event) => {
      state.confirmText = event.target.value;
      const button = container.querySelector('[data-confirm-delete]');
      const user = selectedUser();
      if (button && user) button.disabled = !deleteConfirmEnabled(state.confirmText, user.login);
    });

    container.querySelector('[data-confirm-delete]')?.addEventListener('click', () => confirmDelete());
  }

  function onKey(event) {
    if (!state.dialog) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      closeDialog();
      return;
    }
    if (event.key !== 'Tab') return;
    const dialog = container.querySelector('.users-dialog');
    if (!dialog) return;
    const nodes = [...dialog.querySelectorAll('button, input, select, textarea, a[href]')].filter(
      (el) => !el.disabled,
    );
    if (!nodes.length) return;
    const first = nodes[0];
    const last = nodes[nodes.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  document.addEventListener('keydown', onKey);
  render();
  load();

  return () => {
    document.removeEventListener('keydown', onKey);
  };
}
