import { projectIdFromHash, selectProject } from '../model/project.js';

export function writeProjectHash(id) {
  const next = id ? `#/projects/${encodeURIComponent(id)}` : '#/projects';
  if (location.hash !== next) {
    history.replaceState(null, '', `${location.pathname}${location.search}${next}`);
  }
}

export function pickRememberedProject(projects, rememberedId) {
  const requested = projectIdFromHash(location.hash);
  return selectProject(projects, requested, rememberedId);
}
