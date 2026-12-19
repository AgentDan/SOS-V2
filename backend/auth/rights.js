// Dev and Admin are equal for now; split here later
// Admin will get read-only access to client data (profile, scene, answers, journal) later; it will be part of the Users section; nobody gets write access to client data
const STAFF_PERMISSIONS = Object.freeze(['projects', 'users', 'ai']);

const RIGHTS = Object.freeze({
  dev: STAFF_PERMISSIONS,
  admin: STAFF_PERMISSIONS,
  client: Object.freeze([]),
});

export function permissionsFor(role) {
  const list = RIGHTS[role];
  return list ? [...list] : [];
}

export function hasPermission(role, permission) {
  return permissionsFor(role).includes(permission);
}
