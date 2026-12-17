import { api } from '../../../shared/api/client.js';
import { createdLabel, nextProjectId } from '../model/project.js';

let rememberedId = null;

function present(project) {
  const counts = project.counts || {};
  return {
    id: project.id,
    name: project.name,
    changedLabel: createdLabel(project.createdAt),
    counts: {
      products: Number(counts.products) || 0,
      types: Number(counts.types) || 0,
      kits: 0,
      models: Number(counts.models) || 0,
      rooms: 0,
    },
  };
}

async function fetchProjects() {
  const data = await api('/api/admin/projects');
  return (data.projects || []).map(present);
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
  return present(created.project);
}

export async function renameProject(id, name) {
  const updated = await api(`/api/admin/projects/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: { name: name.trim() },
  });
  rememberedId = id;
  return present(updated.project);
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
