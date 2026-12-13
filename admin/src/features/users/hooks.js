import {
  createUser,
  deleteUser,
  fetchCurrentUser,
  listProjects,
  listUsers,
  setUserPassword,
  updateUser,
} from './api.js';

export function useUsers() {
  return {
    list: listUsers,
    create: createUser,
    update: updateUser,
    setPassword: setUserPassword,
    remove: deleteUser,
    current: fetchCurrentUser,
    projects: listProjects,
  };
}
