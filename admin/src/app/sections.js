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
    group: 'Shop',
    roles: ['dev', 'admin'],
    path: '#/catalog',
    load: () => import('../features/catalog/index.js'),
  },
];

export function sectionById(id) {
  return sections.find((section) => section.id === id) || null;
}

export function sectionFromHash(hash = '') {
  const value = String(hash || '').replace(/^#/, '');
  const match = sections.find((section) => value === `/${section.id}` || value === section.id);
  return match || sectionById('home');
}
