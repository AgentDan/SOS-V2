import { escapeHtml } from '../../../shared/lib/escapeHtml.js';

export function renderDeleteProjectDialog({ project, typed }) {
  const enabled = typed === project.name;
  const counts = project.counts || {};
  return `
    <div class="project-backdrop" data-close-dialog>
      <div class="project-dialog" role="dialog" aria-modal="true" aria-labelledby="delete-project-title">
        <h2 id="delete-project-title">Delete project ${escapeHtml(project.name)}?</h2>
        <p>The whole catalog of this project is deleted with it. This cannot be undone.</p>
        <ul class="project-delete-stats">
          <li><strong>${counts.products || 0}</strong><span>products</span></li>
          <li><strong>${counts.types || 0}</strong><span>types</span></li>
          <li><strong>${counts.kits || 0}</strong><span>kits</span></li>
          <li><strong>${counts.models || 0}</strong><span>3D models</span></li>
          <li><strong>${counts.rooms || 0}</strong><span>rooms</span></li>
        </ul>
        <p class="project-warning">Clients assigned to this project lose access to it.</p>
        <label class="project-field" for="delete-confirm">Type "${escapeHtml(project.name)}" to confirm
          <input id="delete-confirm" data-focus="delete" value="${escapeHtml(typed)}" autocomplete="off" />
        </label>
        <div class="project-dialog-actions">
          <button type="button" class="project-cancel" data-close-dialog>Cancel</button>
          <button type="button" class="project-delete" data-confirm-delete ${enabled ? '' : 'disabled'}>Delete project</button>
        </div>
      </div>
    </div>
  `;
}
