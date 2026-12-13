import { canOpenAdmin as roleCanOpenAdmin } from './access.js';

let currentUser = null;

export function getUser() {
  return currentUser;
}

export function setUser(user) {
  currentUser = user ? { login: user.login, role: user.role } : null;
  return currentUser;
}

export function clearUser() {
  currentUser = null;
}

export function canOpenAdmin(user = currentUser) {
  return roleCanOpenAdmin(user);
}
