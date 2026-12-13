import { escapeHtml } from '../../../shared/lib/escapeHtml.js';
import {
  creatableTypes,
  deleteBlock,
  disableBlock,
  formatCreatedByLine,
  isUserActive,
  typeChangeBlock,
  typeLabel,
  userType,
} from '../model.js';

function fieldError(errors, name) {
  if (!errors?.[name]) return '';
  return `<p class="users-field-error" id="${name}-error">${escapeHtml(errors[name])}</p>`;
}

function invalidClass(errors, name) {
  return errors?.[name] ? ' is-invalid' : '';
}

function projectOptions(projects, selectedId) {
  const options = [`<option value="">No project</option>`];
  for (const project of projects || []) {
    const selected = project.id === selectedId ? ' selected' : '';
    options.push(`<option value="${escapeHtml(project.id)}"${selected}>${escapeHtml(project.name)}</option>`);
  }
  return options.join('');
}

function projectField({ id, projects, selectedId, type, disabled }) {
  if (type !== 'client') return '';
  const emptyHint = (projects || []).length
    ? ''
    : '<p class="users-hint">No projects yet. Create one in Projects, or leave this client without a project.</p>';
  return `
    <label class="field" for="${id}">
      <span>Client project</span>
      <select id="${id}" name="projectId"${disabled ? ' disabled' : ''}>
        ${projectOptions(projects, selectedId)}
      </select>
    </label>
    ${emptyHint}
  `;
}

function typeRadios(actor, selected) {
  const allowed = new Set(creatableTypes(actor));
  return ['dev', 'admin', 'client']
    .map((type) => {
      const disabled = allowed.has(type) ? '' : ' disabled';
      const checked = type === selected ? ' checked' : '';
      return `
        <label class="users-segment${type === selected ? ' is-active' : ''}">
          <input type="radio" name="new-type" value="${type}"${checked}${disabled} />
          <span>${typeLabel(type)}</span>
        </label>
      `;
    })
    .join('');
}

function typeOptions(actor, selected) {
  const allowed = creatableTypes(actor);
  const current = userType({ type: selected });
  const options = new Set(allowed);
  options.add(current);
  return [...options]
    .map((type) => {
      const isSelected = type === current ? ' selected' : '';
      const disabled = allowed.includes(type) || type === current ? '' : ' disabled';
      return `<option value="${type}"${isSelected}${disabled}>${typeLabel(type)}</option>`;
    })
    .join('');
}

export function renderNewUserPanel({ actor, draft, errors, created, projects }) {
  if (created) {
    return `
      <aside class="users-panel" aria-labelledby="users-panel-title">
        <div class="users-panel-head">
          <h2 id="users-panel-title">${escapeHtml(created.login)}</h2>
        </div>
        <p class="users-once-hint">Shown once: pass it to the person</p>
        <label class="field" for="created-password">
          <span>Password</span>
          <input id="created-password" type="text" readonly value="${escapeHtml(created.password)}" />
        </label>
        <div class="users-panel-actions">
          <button type="button" class="users-primary" data-close-created>Done</button>
        </div>
      </aside>
    `;
  }

  const type = draft?.type || (creatableTypes(actor)[0] === 'dev' ? 'client' : creatableTypes(actor)[0] || 'client');

  return `
    <aside class="users-panel" aria-labelledby="users-panel-title">
      <div class="users-panel-head">
        <h2 id="users-panel-title">New user</h2>
      </div>
      <form id="new-user-form" novalidate>
        <label class="field" for="new-login">
          <span>Login</span>
          <input id="new-login" name="login" type="text" autocomplete="off" value="${escapeHtml(draft?.login || '')}" class="${invalidClass(errors, 'login').trim()}" aria-invalid="${errors?.login ? 'true' : 'false'}" ${errors?.login ? 'aria-describedby="login-error"' : ''} />
        </label>
        ${fieldError(errors, 'login')}
        <div class="field">
          <label for="new-password"><span>Password</span></label>
          <div class="users-password-row">
            <input id="new-password" name="password" type="text" autocomplete="new-password" value="${escapeHtml(draft?.password || '')}" class="${invalidClass(errors, 'password').trim()}" aria-invalid="${errors?.password ? 'true' : 'false'}" ${errors?.password ? 'aria-describedby="password-error"' : ''} />
            <button type="button" class="users-secondary" data-generate="new">Generate</button>
          </div>
        </div>
        ${fieldError(errors, 'password')}
        <fieldset class="users-fieldset">
          <legend>Type</legend>
          <div class="users-segments" role="radiogroup" aria-label="Type">
            ${typeRadios(actor, type)}
          </div>
        </fieldset>
        ${fieldError(errors, 'type')}
        ${projectField({ id: 'new-project', projects, selectedId: draft?.projectId || '', type, disabled: false })}
        ${fieldError(errors, 'projectId')}
        ${errors?.form ? `<p class="users-field-error">${escapeHtml(errors.form)}</p>` : ''}
        <div class="users-panel-actions">
          <button type="submit" class="users-primary">Create user</button>
          <button type="button" class="users-secondary" data-close-panel>Cancel</button>
        </div>
      </form>
    </aside>
  `;
}

export function renderEditPanel({ actor, user, users, draft, errors, projects }) {
  const type = draft?.type || userType(user);
  const active = isUserActive(user);
  const disable = disableBlock(actor, user, users);
  const remove = deleteBlock(actor, user, users);
  const typeLock = typeChangeBlock(actor, user);
  const passwordLock = typeLock.blocked;
  const disableLabel = active ? 'Disable' : 'Enable';
  const disableBlocked = active && disable.blocked;
  const enableBlocked = !active && typeLock.blocked;
  const statusBlocked = disableBlocked || enableBlocked;
  const statusReason = disableBlocked ? disable.reason : enableBlocked ? typeLock.reason : '';

  return `
    <aside class="users-panel" aria-labelledby="users-panel-title">
      <div class="users-panel-head">
        <div>
          <h2 id="users-panel-title">${escapeHtml(user.login)}</h2>
          <p class="users-panel-meta">${escapeHtml(formatCreatedByLine(user))}</p>
        </div>
        <span class="role-pill role-${escapeHtml(userType(user))}">${escapeHtml(typeLabel(userType(user)))}</span>
      </div>

      <section class="users-block">
        <h3>Account</h3>
        <label class="field" for="edit-type">
          <span>Type</span>
          <select id="edit-type" name="type"${typeLock.blocked ? ' disabled' : ''}>
            ${typeOptions(actor, type)}
          </select>
        </label>
        ${typeLock.blocked ? `<p class="users-hint">${escapeHtml(typeLock.reason)}</p>` : ''}
        ${fieldError(errors, 'type')}
        ${projectField({
          id: 'edit-project',
          projects,
          selectedId: draft?.projectId ?? user.projectId ?? '',
          type,
          disabled: typeLock.blocked,
        })}
        ${fieldError(errors, 'projectId')}
        <div class="users-active-row">
          <div>
            <p class="users-active-label">${active ? 'Active' : 'Disabled'}</p>
            <p class="users-hint">${active ? 'Disable to block login and keep the record' : 'Enable to allow this person to log in again'}</p>
            ${statusBlocked ? `<p class="users-hint" id="disable-reason">${escapeHtml(statusReason)}</p>` : ''}
          </div>
          <button
            type="button"
            class="users-secondary"
            data-toggle-active
            ${statusBlocked ? 'disabled' : ''}
            ${statusBlocked ? 'title="' + escapeHtml(statusReason) + '"' : ''}
            ${statusBlocked ? 'aria-describedby="disable-reason"' : ''}
          >${disableLabel}</button>
        </div>
      </section>

      <section class="users-block">
        <h3>Password</h3>
        <div class="field">
          <label for="edit-password"><span>New password</span></label>
          <div class="users-password-row">
            <input id="edit-password" name="password" type="text" autocomplete="new-password" value="${escapeHtml(draft?.password || '')}" class="${invalidClass(errors, 'password').trim()}" ${passwordLock ? 'disabled' : ''} aria-invalid="${errors?.password ? 'true' : 'false'}" />
            <button type="button" class="users-secondary" data-generate="edit" ${passwordLock ? 'disabled' : ''}>Generate</button>
          </div>
        </div>
        ${fieldError(errors, 'password')}
        <p class="users-hint">Setting a new password ends all sessions of this user</p>
      </section>

      ${errors?.form ? `<p class="users-field-error">${escapeHtml(errors.form)}</p>` : ''}
      ${draft?.savedPassword ? `<p class="users-once-hint">Shown once: pass it to the person</p><p class="users-saved-password">${escapeHtml(draft.savedPassword)}</p>` : ''}

      <div class="users-panel-actions">
        <button type="button" class="users-primary" data-save-user ${typeLock.blocked && passwordLock ? 'disabled' : ''}>Save changes</button>
        <button type="button" class="users-secondary" data-close-panel>Close</button>
      </div>

      <section class="users-delete-block">
        <div>
          <p class="users-delete-title">Delete user</p>
          <p class="users-hint">Cannot be undone</p>
          ${remove.blocked ? `<p class="users-hint" id="delete-reason">${escapeHtml(remove.reason)}</p>` : ''}
        </div>
        <button
          type="button"
          class="users-danger"
          data-delete-user
          ${remove.blocked ? 'aria-disabled="true"' : ''}
          ${remove.blocked ? 'title="' + escapeHtml(remove.reason) + '"' : ''}
        >Delete…</button>
      </section>
    </aside>
  `;
}

export function renderEmptyPanel() {
  return `
    <aside class="users-panel users-panel-empty">
      <p>Select a user to edit, or create a new one.</p>
    </aside>
  `;
}
