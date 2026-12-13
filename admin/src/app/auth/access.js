import { canOpenAdmin } from '../../shared/lib/session.js';
import { sectionFromHash } from '../sections.js';
import { CLIENT_DENIED_MESSAGE } from '../../features/_legacy/index.js';

export { CLIENT_DENIED_MESSAGE };
export { canOpenAdmin };

export function pageFromHash(hash = '') {
  const value = String(hash || '').replace(/^#/, '');
  if (value === '/login' || value === 'login') return 'login';
  return sectionFromHash(hash).id;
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
  if (page !== 'home' && page !== 'login') {
    return { screen: page, page };
  }
  return { screen: 'home', page: 'home' };
}
