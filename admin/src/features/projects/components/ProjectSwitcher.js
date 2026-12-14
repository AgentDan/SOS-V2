import { escapeHtml } from '../../../shared/lib/escapeHtml.js';
import { filterProjects } from '../model/project.js';

export function renderProjectSwitcher({ projects, currentId, query }) {
  const showSearch = projects.length > 5;
  const visible = filterProjects(projects, showSearch ? query : '');
  const rows = visible.length
    ? visible
        .map((project) => {
          const current = project.id === currentId ? ' is-current' : '';
          return `
            <button type="button" class="project-switch-item${current}" data-switch-project="${escapeHtml(project.id)}" role="option" aria-selected="${project.id === currentId}">
              <span>${escapeHtml(project.name)}</span>
              <span class="project-switch-count">${project.products.length} products</span>
            </button>
          `;
        })
        .join('')
    : '<p class="project-switch-empty">No projects match</p>';
  const search = showSearch
    ? `<label class="project-find"><span class="visually-hidden">Find a project</span><input id="project-find" type="search" placeholder="Find a project" value="${escapeHtml(query)}" /></label>`
    : '';
  return `
    <div class="project-switch" role="listbox" aria-label="Switch project">
      <p class="project-switch-label">Switch project</p>
      ${search}
      ${rows}
    </div>
  `;
}
