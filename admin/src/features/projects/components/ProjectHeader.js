import { escapeHtml } from '../../../shared/lib/escapeHtml.js';
import { projectAbbreviation } from '../model/project.js';
import { renderProjectSwitcher } from './ProjectSwitcher.js';

export function renderProjectHeader({ project, projects, renaming, renameValue, renameError, switcherOpen, switcherQuery }) {
  const abbr = projectAbbreviation(project.name);
  const name = renaming
    ? `
      <form class="project-rename" data-rename-form>
        <label class="visually-hidden" for="rename-name">Project name</label>
        <input id="rename-name" data-focus="rename" value="${escapeHtml(renameValue)}" maxlength="60" />
        <button type="submit" class="project-save">Save</button>
        <button type="button" class="project-cancel" data-rename-cancel>Cancel</button>
      </form>
      ${renameError ? `<p class="project-field-error" role="alert">${escapeHtml(renameError)}</p>` : ''}
    `
    : `
      <button type="button" class="project-name" data-open-switcher aria-expanded="${switcherOpen}" aria-haspopup="listbox">
        <span>${escapeHtml(project.name)}</span>
        <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>
      </button>
    `;
  return `
    <div class="project-block">
      <div class="project-identity">
        <span class="project-abbr" aria-hidden="true">${escapeHtml(abbr)}</span>
        <div class="project-identity-text">
          ${name}
          <p class="project-changed">${escapeHtml(project.changedLabel)}</p>
          ${switcherOpen ? renderProjectSwitcher({ projects, currentId: project.id, query: switcherQuery }) : ''}
        </div>
      </div>
      <div class="project-actions">
        <button type="button" class="project-ghost" data-new-project>+ New project</button>
        <button type="button" class="project-ghost" data-rename>Rename</button>
        <button type="button" class="project-danger" data-delete-project>Delete</button>
      </div>
    </div>
  `;
}
