import { escapeHtml } from '../../../shared/lib/escapeHtml.js';
import { DELETE_REASONS, deleteConfirmEnabled } from '../model.js';

export function renderDeleteDialog({ user, typed, error }) {
  const enabled = deleteConfirmEnabled(typed, user.login);
  return `
    <div class="users-dialog-backdrop" data-dialog-backdrop>
      <div class="users-dialog" role="dialog" aria-modal="true" aria-labelledby="delete-dialog-title">
        <h2 id="delete-dialog-title">Delete user ${escapeHtml(user.login)}?</h2>
        <p>The account is removed, all sessions end at once, and this cannot be undone.</p>
        <p class="users-amber">Not sure? Use Disable instead</p>
        <label class="field" for="delete-confirm">
          <span>Type ${escapeHtml(user.login)} to confirm</span>
          <input id="delete-confirm" type="text" autocomplete="off" value="${escapeHtml(typed || '')}" />
        </label>
        ${error ? `<p class="users-field-error">${escapeHtml(error)}</p>` : ''}
        <div class="users-panel-actions">
          <button type="button" class="users-danger-solid" data-confirm-delete ${enabled ? '' : 'disabled'}>Delete user</button>
          <button type="button" class="users-secondary" data-cancel-dialog>Cancel</button>
        </div>
      </div>
    </div>
  `;
}

export function renderBlockedDialog({ user }) {
  const items = DELETE_REASONS.map((reason) => `<li>${escapeHtml(reason)}</li>`).join('');
  return `
    <div class="users-dialog-backdrop" data-dialog-backdrop>
      <div class="users-dialog" role="dialog" aria-modal="true" aria-labelledby="blocked-dialog-title">
        <h2 id="blocked-dialog-title">You cannot delete ${escapeHtml(user.login)}</h2>
        <ul class="users-reason-list">${items}</ul>
        <div class="users-panel-actions">
          <button type="button" class="users-secondary" data-cancel-dialog>Close</button>
        </div>
      </div>
    </div>
  `;
}
