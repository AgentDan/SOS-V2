export const sections = [
  {
    id: 'home',
    title: 'Home',
    group: null,
    path: '#/home',
    load: () => import('../features/home/index.js'),
  },
  {
    id: 'catalog',
    title: 'Catalog',
    group: 'System',
    permission: 'projects',
    path: '#/catalog',
    load: () => import('../features/catalog/index.js'),
  },
  {
    id: 'users',
    title: 'Users',
    group: 'System',
    permission: 'users',
    path: '#/users',
    rail: true,
    load: () => import('../features/users/index.js'),
  },
  {
    id: 'projects',
    title: 'Projects',
    group: 'System',
    permission: 'projects',
    path: '#/projects',
    rail: true,
    load: () => import('../features/projects/index.js'),
  },
  {
    id: 'ai',
    title: 'AI',
    group: 'System',
    permission: 'ai',
    path: '#/ai',
    rail: true,
    load: () => import('../features/ai/index.js'),
  },
];

export function sectionById(id) {
  return sections.find((section) => section.id === id) || null;
}

export function sectionFromHash(hash = '') {
  const raw = String(hash || '').replace(/^#/, '').split('?')[0].replace(/\/+$/, '');
  const path = raw.startsWith('/') ? raw : `/${raw}`;
  if (path === '/') return sectionById('home');
  const match = sections.find(
    (section) => path === `/${section.id}` || path.startsWith(`/${section.id}/`),
  );
  return match || sectionById('home');
}

export function sectionsForPermissions(permissions) {
  const granted = new Set(Array.isArray(permissions) ? permissions : []);
  return sections.filter((section) => !section.permission || granted.has(section.permission));
}

export function userHasSectionAccess(user, section) {
  if (!section) return true;
  if (!section.permission) return true;
  return Array.isArray(user?.permissions) && user.permissions.includes(section.permission);
}
