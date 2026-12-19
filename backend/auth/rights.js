// Dev and Admin are equal for now; split here later
const STAFF_PERMISSIONS = Object.freeze([
  'users:manage',
  'projects:manage',
  'catalog:manage',
  'publish:view',
  'ai:manage',
  'clientData:read',
]);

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
