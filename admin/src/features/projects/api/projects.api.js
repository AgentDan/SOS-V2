import { api } from '../../../shared/api/client.js';
import { createdLabel, exportFileName, nextProjectId } from '../model/project.js';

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

export async function exportProject(id, name) {
  const bundle = await api(`/api/admin/projects/${encodeURIComponent(id)}/export`);
  const blob = new Blob([`${JSON.stringify(bundle, null, 2)}\n`], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = exportFileName(name);
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
  return bundle;
}

export async function importProject(text) {
  const created = await api('/api/admin/projects/import', {
    method: 'POST',
    raw: true,
    body: text,
    headers: { 'Content-Type': 'application/json' },
  });
  rememberedId = created.project.id;
  return present(created.project);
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
