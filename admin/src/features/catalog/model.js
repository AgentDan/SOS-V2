export const SAMPLE_PRODUCTS = [
  {
    id: 'desk-140',
    sku: 'DESK-140',
    name: 'Desk 1400×700',
    type: 'Desk',
    sizeMm: '1400 × 700',
    hasModel: true,
    priceEur: 189,
  },
  {
    id: 'mon-2',
    sku: 'MON-2',
    name: 'Monitor',
    type: 'Monitor',
    sizeMm: '—',
    hasModel: true,
    priceEur: 249,
  },
  {
    id: 'chair',
    sku: 'CHAIR',
    name: 'Lumbar',
    type: 'Chair',
    sizeMm: '—',
    hasModel: true,
    priceEur: 129,
  },
  {
    id: 'ped-1',
    sku: 'PED-1',
    name: 'Under-desk',
    type: 'Pedestal',
    sizeMm: '—',
    hasModel: true,
    priceEur: 99,
  },
  {
    id: 'cab-1',
    sku: 'CAB-1',
    name: 'Cabinet',
    type: 'Cabinet',
    sizeMm: '—',
    hasModel: true,
    priceEur: 159,
  },
  {
    id: 'lamp-desk',
    sku: 'LAMP',
    name: 'Desk lamp',
    type: 'Lamp',
    sizeMm: '—',
    hasModel: true,
    priceEur: 39,
  },
  {
    id: 'arm-3',
    sku: 'ARM-3',
    name: 'Triple monitor arm',
    type: 'Arm',
    sizeMm: '—',
    hasModel: true,
    priceEur: 79,
  },
  {
    id: 'lamp-remote',
    sku: 'LAMP',
    name: 'Remote',
    type: 'Lamp',
    sizeMm: '—',
    hasModel: true,
    priceEur: 45,
  },
];

export const CATALOG_TABS = [
  { id: 'products', label: 'Products' },
  { id: 'types', label: 'Types' },
  { id: 'kits', label: 'Kits' },
  { id: 'models', label: '3D models' },
];

const TAB_IDS = new Set(CATALOG_TABS.map((tab) => tab.id));

const TYPE_LABELS = {
  Desk: 'Desks',
  Monitor: 'Monitors',
  Chair: 'Chairs',
  Pedestal: 'Pedestals',
  Cabinet: 'Cabinets',
  Lamp: 'Lamps',
  Arm: 'Arms',
};

function searchParams(search = '') {
  return new URLSearchParams(String(search).replace(/^\?/, ''));
}

export function catalogTabFromSearch(search = '') {
  const tab = searchParams(search).get('tab');
  if (tab && TAB_IDS.has(tab)) return tab;
  return 'products';
}

export function catalogTypeFromSearch(search = '') {
  const type = searchParams(search).get('type') || 'all';
  const known = new Set(SAMPLE_PRODUCTS.map((product) => product.type));
  if (type === 'all' || known.has(type)) return type;
  return 'all';
}

export function catalogAddress({ tab = 'products', type = 'all' } = {}) {
  const params = new URLSearchParams();
  params.set('tab', tab);
  if (type && type !== 'all') params.set('type', type);
  return `?${params.toString()}#/catalog`;
}

export function productsForType(type = 'all', products = SAMPLE_PRODUCTS) {
  if (!type || type === 'all') return products;
  return products.filter((product) => product.type === type);
}

export function catalogChips(products = SAMPLE_PRODUCTS) {
  const chips = [{ id: 'all', label: 'All', count: products.length }];
  const seen = [];
  for (const product of products) {
    if (!seen.includes(product.type)) seen.push(product.type);
  }
  for (const type of seen) {
    chips.push({
      id: type,
      label: TYPE_LABELS[type] || type,
      count: products.filter((product) => product.type === type).length,
    });
  }
  return chips;
}

export function openCatalog({ hash = '#/catalog', search = '' } = {}) {
  const path = String(hash || '').replace(/^#/, '').split('?')[0];
  const onCatalog = path === '/catalog' || path === 'catalog' || path.startsWith('/catalog/');
  return {
    page: onCatalog ? 'catalog' : null,
    tab: catalogTabFromSearch(search),
    redirect: null,
  };
}
