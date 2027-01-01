export const USER_TYPES = ['dev', 'admin', 'client'];
export const USER_STATUSES = ['active', 'disabled', 'archived'];

export function hasPermission(actor, permission) {
  return Array.isArray(actor?.permissions) && actor.permissions.includes(permission);
}

export function normalizeType(value) {
  return String(value || '').trim().toLowerCase();
}

export function typeLabel(value) {
  const type = normalizeType(value);
  if (type === 'dev') return 'Dev';
  if (type === 'admin') return 'Admin';
  if (type === 'client') return 'Client';
  return value || '';
}

export function userType(user) {
  return normalizeType(user?.type || user?.role);
}

export function isTestClient(user) {
  return userType(user) === 'client' && user?.test === true;
}

export function canEditTestFlag(actor) {
  return actor?.role === 'dev';
}

export function readUserStatus(user) {
  if (!user) return 'disabled';
  const status = typeof user.status === 'string' ? user.status.trim().toLowerCase() : '';
  if (USER_STATUSES.includes(status)) return status;
  if (user.active === false || user.disabled === true) return 'disabled';
  return 'active';
}

export function isUserActive(user) {
  return readUserStatus(user) === 'active';
}

export function statusLabel(value) {
  const status = typeof value === 'string' ? value.trim().toLowerCase() : readUserStatus(value);
  if (status === 'disabled') return 'Disabled';
  if (status === 'archived') return 'Archived';
  return 'Active';
}

export function statusHint(user) {
  const status = readUserStatus(user);
  if (status === 'disabled') return 'Login is blocked. The record stays in the list.';
  if (status === 'archived') return 'The account is archived and cannot log in.';
  return 'This person can log in.';
}

export function isSelf(actor, target) {
  if (!actor || !target) return false;
  if (actor.id && target.id) return actor.id === target.id;
  return String(actor.login || '').toLowerCase() === String(target.login || '').toLowerCase();
}

export function actorMayManageType(actor, targetType) {
  return hasPermission(actor, 'users') && USER_TYPES.includes(normalizeType(targetType));
}

export function canManageUser(actor, target) {
  if (!actor || !target) return false;
  return actorMayManageType(actor, userType(target));
}

export function creatableTypes(actor) {
  if (!hasPermission(actor, 'users')) return [];
  return [...USER_TYPES];
}

export function activeDevCount(users) {
  return (users || []).filter((user) => userType(user) === 'dev' && isUserActive(user)).length;
}

export function isLastActiveDev(target, users) {
  if (!target || userType(target) !== 'dev' || !isUserActive(target)) return false;
  return activeDevCount(users) <= 1;
}

export function disableBlock(actor, target, users) {
  return statusChangeBlock(actor, target, users, 'disabled');
}

export function statusChangeBlock(actor, target, users, nextStatus = readUserStatus(target)) {
  if (!target) return { blocked: true, reason: 'No user selected' };
  if (!canManageUser(actor, target)) {
    return { blocked: true, reason: 'You cannot change this account' };
  }
  const current = readUserStatus(target);
  const wanted = USER_STATUSES.includes(nextStatus) ? nextStatus : current;
  if (wanted === current) return { blocked: false, reason: '' };
  if (isSelf(actor, target) && wanted !== 'active') {
    return {
      blocked: true,
      reason: wanted === 'archived' ? 'You cannot archive your own account' : 'You cannot disable your own account',
    };
  }
  if (isUserActive(target) && wanted !== 'active' && isLastActiveDev(target, users)) {
    return {
      blocked: true,
      reason: wanted === 'archived' ? 'You cannot archive the last active Dev' : 'You cannot disable the last active Dev',
    };
  }
  return { blocked: false, reason: '' };
}

export function statusSelectBlock(actor, target, users) {
  if (!target) return { blocked: true, reason: 'No user selected' };
  if (!canManageUser(actor, target)) {
    return { blocked: true, reason: 'You cannot change this account' };
  }
  if (isSelf(actor, target)) {
    return { blocked: true, reason: 'You cannot change the status of your own account' };
  }
  if (isLastActiveDev(target, users)) {
    return { blocked: true, reason: 'You cannot change the status of the last active Dev' };
  }
  return { blocked: false, reason: '' };
}

export function deleteBlock(actor, target, users) {
  if (!target) return { blocked: true, reason: 'No user selected' };
  if (!canManageUser(actor, target)) {
    return { blocked: true, reason: 'You cannot delete this account' };
  }
  if (isSelf(actor, target)) {
    return { blocked: true, reason: 'You cannot delete your own account' };
  }
  if (isLastActiveDev(target, users)) {
    return { blocked: true, reason: 'You cannot delete the last active Dev' };
  }
  return { blocked: false, reason: '' };
}

export function typeChangeBlock(actor, target) {
  if (!canManageUser(actor, target)) {
    return { blocked: true, reason: 'You cannot change this account' };
  }
  return { blocked: false, reason: '' };
}

export const DELETE_REASONS = [
  'You cannot delete your own account',
  'You cannot delete the last active Dev',
];

export function deleteConfirmEnabled(typed, login) {
  return String(typed ?? '') === String(login ?? '');
}

export function typeCounts(users) {
  const list = users || [];
  return {
    all: list.length,
    dev: list.filter((user) => userType(user) === 'dev').length,
    admin: list.filter((user) => userType(user) === 'admin').length,
    client: list.filter((user) => userType(user) === 'client').length,
  };
}

export function statusCounts(users) {
  const list = users || [];
  return {
    all: list.length,
    active: list.filter((user) => readUserStatus(user) === 'active').length,
    disabled: list.filter((user) => readUserStatus(user) === 'disabled').length,
    archived: list.filter((user) => readUserStatus(user) === 'archived').length,
  };
}

export function filterUsers(users, { query = '', type = 'all', status = 'all' } = {}) {
  const needle = String(query || '').trim().toLowerCase();
  const wanted = normalizeType(type);
  const wantedStatus = String(status || 'all').trim().toLowerCase();
  return (users || []).filter((user) => {
    if (wanted && wanted !== 'all' && userType(user) !== wanted) return false;
    if (wantedStatus && wantedStatus !== 'all' && readUserStatus(user) !== wantedStatus) return false;
    if (!needle) return true;
    return String(user.login || '').toLowerCase().includes(needle);
  });
}

export function generatePassword(length = 14) {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
  const size = Math.max(12, Number(length) || 14);
  const bytes = new Uint8Array(size);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => alphabet[byte % alphabet.length]).join('');
}

function startOfDay(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

export function formatCreated(value) {
  if (!value) return 'unknown';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'unknown';
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

export function formatLastLogin(value, now = new Date()) {
  if (!value) return 'never';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'never';
  const dayDiff = Math.round((startOfDay(now) - startOfDay(date)) / 86400000);
  if (dayDiff <= 0) {
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');
    return `today, ${hours}:${minutes}`;
  }
  if (dayDiff === 1) return 'yesterday';
  if (dayDiff < 14) return `${dayDiff} days ago`;
  return formatCreated(value);
}

export function formatCreatedByLine(user, now = new Date()) {
  const created = formatCreated(user?.createdAt);
  const by = user?.createdBy || 'unknown';
  const last = formatLastLogin(user?.lastLoginAt, now);
  return `Created ${created} by ${by} · last login ${last}`;
}

export function dialogStatusLabel(status) {
  if (status === 'not-started') return 'Not started';
  if (status === 'in-progress') return 'In progress';
  if (status === 'done') return 'Done';
  return '';
}

export function dialogQuestionLabel(text, id) {
  if (typeof text === 'string' && text.trim()) return text;
  return `Question ${id}`;
}

export function formatDialogDate(value) {
  if (!value) return 'unknown';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'unknown';
  return date.toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
