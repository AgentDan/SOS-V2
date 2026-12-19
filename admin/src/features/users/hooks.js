import {
  createUser,
  deleteUser,
  fetchCurrentUser,
  getUserDialog,
  listProjects,
  listUsers,
  resetUserDialog,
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
    dialog: getUserDialog,
    resetDialog: resetUserDialog,
  };
}
