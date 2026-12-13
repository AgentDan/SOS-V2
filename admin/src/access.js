export const CLIENT_DENIED_MESSAGE = 'This account has no access to the admin';

export function canOpenAdmin(user) {
  return Boolean(user && (user.role === 'dev' || user.role === 'admin'));
}

export function pageFromHash(hash = '') {
  const value = String(hash || '').replace(/^#/, '');
  if (value === '/catalog' || value === 'catalog') return 'catalog';
  if (value === '/login' || value === 'login') return 'login';
  return 'home';
}

export function resolveAdminScreen(user, hash = '') {
  if (!user) {
    return { screen: 'login', page: 'login' };
  }
  if (!canOpenAdmin(user)) {
    return {
      screen: 'denied',
      page: 'denied',
      message: CLIENT_DENIED_MESSAGE,
    };
  }
  const page = pageFromHash(hash);
  if (page === 'catalog') {
    return { screen: 'catalog', page: 'catalog' };
  }
  return { screen: 'home', page: 'home' };
}
