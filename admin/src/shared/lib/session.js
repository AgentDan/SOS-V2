let currentUser = null;

export function getUser() {
  return currentUser;
}

export function setUser(user) {
  currentUser = user
    ? {
        login: user.login,
        role: user.role,
        permissions: Array.isArray(user.permissions) ? [...user.permissions] : [],
      }
    : null;
  return currentUser;
}

export function clearUser() {
  currentUser = null;
}

export function canOpenAdmin(user = currentUser) {
  return Boolean(user && (user.role === 'dev' || user.role === 'admin'));
}
