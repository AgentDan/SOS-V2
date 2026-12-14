export function ensureCatalogTab() {
  if (typeof location === 'undefined') return '';
  const params = new URLSearchParams(location.search);
  if (params.get('tab')) return location.search;
  params.set('tab', 'products');
  const next = `?${params.toString()}`;
  if (typeof history !== 'undefined') {
    history.replaceState(null, '', `${location.pathname}${next}${location.hash || '#/catalog'}`);
  }
  return next;
}
