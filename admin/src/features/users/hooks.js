import { createUser, deleteUser, listUsers, updateUser } from './api.js';

export function useUsers() {
  return {
    list: listUsers,
    create: createUser,
    update: updateUser,
    remove: deleteUser,
  };
}
