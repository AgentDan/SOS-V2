export const sections = [
  {
    id: 'home',
    title: 'Home',
    group: null,
    roles: ['dev', 'admin'],
    path: '#/home',
    load: () => import('../features/home/index.js'),
  },
  {
    id: 'catalog',
    title: 'Catalog',
    group: 'System',
    roles: ['dev', 'admin'],
    path: '#/catalog',
    load: () => import('../features/catalog/index.js'),
  },
  {
    id: 'users',
    title: 'Users',
    group: 'System',
    roles: ['dev', 'admin'],
    path: '#/users',
    rail: true,
    load: () => import('../features/users/index.js'),
  },
  {
    id: 'projects',
    title: 'Projects',
    group: 'System',
    roles: ['dev', 'admin'],
    path: '#/projects',
    rail: true,
    load: () => import('../features/projects/index.js'),
  },
  {
    id: 'ai',
    title: 'AI',
    group: 'System',
    roles: ['dev', 'admin'],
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
