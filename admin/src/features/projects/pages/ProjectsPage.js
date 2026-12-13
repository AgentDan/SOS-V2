import { escapeHtml } from '../../../shared/lib/escapeHtml.js';
import { useProjects } from '../hooks.js';
import { clientsForProject } from '../model.js';
import '../projects.css';

export function mountProjects(container) {
  const projectsApi = useProjects();
  const state = {
    projects: [],
    users: [],
    loading: true,
    error: null,
    selectedId: null,
    nameError: '',
    editError: '',
    notice: '',
    draftName: '',
  };

  function selected() {
    return state.projects.find((project) => project.id === state.selectedId) || null;
  }

  function render() {
    const current = selected();
    const attached = current ? clientsForProject(state.users, current.id) : [];
    const rows = state.projects
      .map((project) => {
        const count = clientsForProject(state.users, project.id).length;
        const selectedClass = project.id === state.selectedId ? ' is-selected' : '';
        return `
          <tr class="projects-row${selectedClass}" data-project-id="${escapeHtml(project.id)}">
            <td>
              <button type="button" class="projects-name-button" data-open-project="${escapeHtml(project.id)}">${escapeHtml(project.name)}</button>
            </td>
            <td>${count}</td>
            <td>${escapeHtml(project.createdBy || 'unknown')}</td>
          </tr>
        `;
      })
      .join('');

    container.innerHTML = `
      <div class="projects-page">
        <div class="projects-page-head">
          <div>
            <h1>Projects</h1>
            <p class="projects-lead">Create projects and attach each client to one project, or leave the client without a project.</p>
          </div>
        </div>
        <p class="projects-status" role="status">${escapeHtml(state.notice)}</p>
        ${
          state.error
            ? `<div class="projects-error" role="alert">
                <p>${escapeHtml(state.error)}</p>
                <button type="button" class="projects-secondary" data-retry>Try again</button>
              </div>`
            : ''
        }
        <div class="projects-layout">
          <section class="projects-card">
            <form class="projects-create" id="project-create-form" novalidate>
              <label class="field" for="project-name">
                <span>Project name</span>
                <input id="project-name" name="name" type="text" autocomplete="off" class="${state.nameError ? 'is-invalid' : ''}" />
              </label>
              ${state.nameError ? `<p class="projects-field-error">${escapeHtml(state.nameError)}</p>` : ''}
              <button type="submit" class="projects-primary">Create project</button>
            </form>
            ${
              state.loading
                ? '<p class="projects-loading">Loading projects…</p>'
                : state.projects.length
                  ? `<table class="projects-table">
                      <thead>
                        <tr>
                          <th scope="col">Name</th>
                          <th scope="col">Clients</th>
                          <th scope="col">Created by</th>
                        </tr>
                      </thead>
                      <tbody>${rows}</tbody>
                    </table>`
                  : '<p class="projects-empty">No projects yet</p>'
            }
          </section>
          <aside class="projects-panel">
            ${
              current
                ? `<h2>${escapeHtml(current.name)}</h2>
                  <form id="project-edit-form" novalidate>
                    <label class="field" for="project-edit-name">
                      <span>Name</span>
                      <input id="project-edit-name" name="name" type="text" value="${escapeHtml(state.draftName || current.name)}" class="${state.editError ? 'is-invalid' : ''}" />
                    </label>
                    ${state.editError ? `<p class="projects-field-error">${escapeHtml(state.editError)}</p>` : ''}
                    <div class="projects-actions">
                      <button type="submit" class="projects-primary">Save name</button>
                      <button type="button" class="projects-danger" data-delete-project>Delete project</button>
                    </div>
                  </form>
                  <p class="projects-hint">Clients attached to this project</p>
                  ${
                    attached.length
                      ? `<ul class="projects-clients">${attached.map((user) => `<li>${escapeHtml(user.login)}</li>`).join('')}</ul>`
                      : '<p class="projects-hint">No clients attached</p>'
                  }`
                : '<p class="projects-hint">Select a project to rename it or see attached clients.</p>'
            }
          </aside>
        </div>
      </div>
    `;

    bind();
  }

  async function load() {
    state.loading = true;
    state.error = null;
    render();
    try {
      const [projectData, userData] = await Promise.all([projectsApi.list(), projectsApi.users()]);
      state.projects = projectData?.projects || [];
      state.users = userData?.users || [];
      state.loading = false;
      if (state.selectedId && !state.projects.some((project) => project.id === state.selectedId)) {
        state.selectedId = null;
      }
      render();
    } catch (err) {
      state.loading = false;
      state.error = err.message || 'Could not load projects';
      render();
    }
  }

  function bind() {
    container.querySelector('[data-retry]')?.addEventListener('click', () => load());

    container.querySelector('#project-create-form')?.addEventListener('submit', async (event) => {
      event.preventDefault();
      const name = event.currentTarget.name.value;
      state.nameError = '';
      try {
        const created = await projectsApi.create({ name });
        state.notice = 'Project created';
        state.selectedId = created?.project?.id || null;
        state.draftName = created?.project?.name || '';
        await load();
      } catch (err) {
        state.nameError = err.message || 'Could not create the project';
        render();
        container.querySelector('#project-name')?.focus();
      }
    });

    container.querySelectorAll('[data-open-project]').forEach((button) => {
      button.addEventListener('click', (event) => {
        event.stopPropagation();
        const project = state.projects.find((item) => item.id === button.dataset.openProject);
        state.selectedId = project?.id || null;
        state.draftName = project?.name || '';
        state.editError = '';
        render();
      });
    });

    container.querySelectorAll('.projects-row').forEach((row) => {
      row.addEventListener('click', () => {
        const project = state.projects.find((item) => item.id === row.dataset.projectId);
        state.selectedId = project?.id || null;
        state.draftName = project?.name || '';
        state.editError = '';
        render();
      });
    });

    container.querySelector('#project-edit-form')?.addEventListener('submit', async (event) => {
      event.preventDefault();
      const current = selected();
      if (!current) return;
      state.editError = '';
      try {
        await projectsApi.update(current.id, { name: event.currentTarget.name.value });
        state.notice = 'Project saved';
        state.draftName = event.currentTarget.name.value.trim();
        await load();
      } catch (err) {
        state.editError = err.message || 'Could not save the project';
        render();
      }
    });

    container.querySelector('[data-delete-project]')?.addEventListener('click', async () => {
      const current = selected();
      if (!current) return;
      const ok = window.confirm(`Delete project ${current.name}? Attached clients will have no project.`);
      if (!ok) return;
      try {
        await projectsApi.remove(current.id);
        state.notice = 'Project deleted';
        state.selectedId = null;
        await load();
      } catch (err) {
        state.editError = err.message || 'Could not delete the project';
        render();
      }
    });
  }

  render();
  load();
  return () => {};
}
