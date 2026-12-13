import { createProject, deleteProject, listProjects, listUsers, updateProject } from './api.js';

export function useProjects() {
  return {
    list: listProjects,
    create: createProject,
    update: updateProject,
    remove: deleteProject,
    users: listUsers,
  };
}
