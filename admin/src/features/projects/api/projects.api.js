import { api } from '../../../shared/api/client.js';
import { createdLabel, nextProjectId } from '../model/project.js';
import { listModels } from './models.api.js';

let rememberedId = null;

function present(project, models) {
  return {
    id: project.id,
    name: project.name,
    changedLabel: createdLabel(project.createdAt),
    counts: { products: 0, types: 0, kits: 0, models, rooms: 0 },
    products: [],
  };
}

async function modelCount(projectId) {
  try {
    const data = await listModels(projectId);
    return Array.isArray(data?.models) ? data.models.length : 0;
  } catch (err) {
    if (err.status === 503) return 0;
    throw err;
  }
}

async function fetchProjects() {
  const data = await api('/api/admin/projects');
  return Promise.all((data.projects || []).map(async (project) => present(project, await modelCount(project.id))));
}

export async function listProjects() {
  const projects = await fetchProjects();
  if (rememberedId && !projects.some((project) => project.id === rememberedId)) {
    rememberedId = projects[0]?.id || null;
  }
  return { projects, currentId: rememberedId };
}

export async function rememberProject(id) {
  rememberedId = id;
  return rememberedId;
}

export async function createProject({ name }) {
  const created = await api('/api/admin/projects', { method: 'POST', body: { name: name.trim() } });
  rememberedId = created.project.id;
  return present(created.project, 0);
}

export async function renameProject(id, name) {
  const updated = await api(`/api/admin/projects/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: { name: name.trim() },
  });
  rememberedId = id;
  return present(updated.project, await modelCount(id));
}

export async function deleteProject(id) {
  const current = await fetchProjects();
  const nextId = nextProjectId(current, id);
  await api(`/api/admin/projects/${encodeURIComponent(id)}`, { method: 'DELETE' });
  rememberedId = nextId;
  const projects = await fetchProjects();
  const currentId = nextId && projects.some((project) => project.id === nextId) ? nextId : projects[0]?.id || null;
  rememberedId = currentId;
  return { currentId, projects };
}

export async function updateProduct() {
  const error = new Error('Not built yet');
  error.status = 404;
  throw error;
}
