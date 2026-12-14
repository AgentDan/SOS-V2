import { escapeHtml } from '../../../shared/lib/escapeHtml.js';

export function renderNewProjectDialog({ projects, name, mode, copyFromId, error }) {
  const options = projects
    .map((project) => {
      const selected = project.id === copyFromId ? ' selected' : '';
      return `<option value="${escapeHtml(project.id)}"${selected}>${escapeHtml(project.name)}</option>`;
    })
    .join('');
  const copySelect =
    mode === 'copy'
      ? `<label class="project-copy"><span class="visually-hidden">Project to copy</span><select id="copy-from">${options}</select></label>`
      : '';
  return `
    <div class="project-backdrop" data-close-dialog>
      <div class="project-dialog" role="dialog" aria-modal="true" aria-labelledby="new-project-title">
        <h2 id="new-project-title">New project</h2>
        <label class="project-field" for="new-project-name">Project name
          <input id="new-project-name" data-focus="new" value="${escapeHtml(name)}" maxlength="60" placeholder="For example: Studio Pro" />
        </label>
        ${error ? `<p class="project-field-error" role="alert">${escapeHtml(error)}</p>` : ''}
        <p class="project-hint">You can rename it any time.</p>
        <fieldset class="project-start">
          <legend>Start from</legend>
          <label class="project-choice${mode === 'empty' ? ' is-selected' : ''}">
            <input type="radio" name="start-from" value="empty" ${mode === 'empty' ? 'checked' : ''} />
            <span><strong>Empty project</strong><small>A clean catalog: add types, models and kits yourself</small></span>
          </label>
          <label class="project-choice${mode === 'copy' ? ' is-selected' : ''}">
            <input type="radio" name="start-from" value="copy" ${mode === 'copy' ? 'checked' : ''} />
            <span><strong>Copy of another project</strong><small>Takes its whole catalog as a starting point</small></span>
          </label>
          ${copySelect}
        </fieldset>
        <div class="project-dialog-actions">
          <button type="button" class="project-cancel" data-close-dialog>Cancel</button>
          <button type="button" class="project-save" data-create-project>Create project</button>
        </div>
      </div>
    </div>
  `;
}
