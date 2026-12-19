import { canOpenAdmin } from '../../shared/lib/session.js';
import { sectionById, sectionFromHash, userHasSectionAccess } from '../sections.js';
import { CLIENT_DENIED_MESSAGE } from '../../features/_legacy/index.js';

export { CLIENT_DENIED_MESSAGE };
export { canOpenAdmin };

export const SECTION_DENIED_MESSAGE = 'You do not have access to this section';

export function pageFromHash(hash = '') {
  return sectionFromHash(hash).id;
}

export function resolveAdminScreen(user, hash = '') {
  if (!user) {
    return { screen: 'signin', page: 'signin' };
  }
  if (!canOpenAdmin(user)) {
    return {
      screen: 'denied',
      page: 'denied',
      message: CLIENT_DENIED_MESSAGE,
    };
  }
  const page = pageFromHash(hash);
  const section = sectionById(page);
  if (section && !userHasSectionAccess(user, section)) {
    return {
      screen: 'section-denied',
      page,
      message: SECTION_DENIED_MESSAGE,
    };
  }
  if (page === 'catalog') {
    return { screen: 'catalog', page: 'catalog' };
  }
  if (page !== 'home') {
    return { screen: page, page };
  }
  return { screen: 'home', page: 'home' };
}
