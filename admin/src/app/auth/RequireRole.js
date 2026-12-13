import { canOpenAdmin } from '../../shared/lib/session.js';
import { sectionById } from '../sections.js';

export function RequireRole(user, sectionId) {
  if (!canOpenAdmin(user)) return false;
  if (!sectionId || sectionId === 'login' || sectionId === 'denied') return true;
  const section = sectionById(sectionId);
  if (!section) return true;
  return section.roles.includes(user.role);
}
