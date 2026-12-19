import {
  createProject,
  deleteProject,
  exportProject,
  importProject,
  listProjects,
  rememberProject,
  renameProject,
} from '../api/projects.api.js';

export function useProjects() {
  return {
    load: listProjects,
    remember: rememberProject,
    create: createProject,
    rename: renameProject,
    remove: deleteProject,
    exportOne: exportProject,
    importOne: importProject,
  };
}
