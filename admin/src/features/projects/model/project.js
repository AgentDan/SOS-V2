export function projectNameError(name, projects = [], ignoreId = null) {
  const trimmed = typeof name === 'string' ? name.trim() : '';
  if (!trimmed) return 'Project name is required';
  if (trimmed.length > 60) return 'Project name must be 60 characters or fewer';
  const taken = projects.some(
    (project) => project.id !== ignoreId && project.name.trim().toLowerCase() === trimmed.toLowerCase(),
  );
  if (taken) return 'A project with this name already exists';
  return '';
}

export function projectAbbreviation(name) {
  const words = String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return '';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function createdLabel(iso) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Created';
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `Created ${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}, ${hours}:${minutes}`;
}

export function formatChanged(date = new Date()) {
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `Changed today, ${hours}:${minutes}`;
}

export function nextProjectId(projects, deletedId) {
  const index = projects.findIndex((project) => project.id === deletedId);
  const rest = projects.filter((project) => project.id !== deletedId);
  if (rest.length === 0 || index < 0) return rest[0]?.id || null;
  return rest[Math.min(index, rest.length - 1)].id;
}

export function selectProject(projects, requestedId, rememberedId) {
  if (requestedId && projects.some((project) => project.id === requestedId)) return requestedId;
  if (rememberedId && projects.some((project) => project.id === rememberedId)) return rememberedId;
  return projects[0] ? projects[0].id : null;
}

export function filterProjects(projects, query) {
  const needle = String(query || '').trim().toLowerCase();
  if (!needle) return projects;
  return projects.filter((project) => project.name.toLowerCase().includes(needle));
}

export function countWithoutModel(products = []) {
  return products.filter((product) => !product.hasModel).length;
}

export function filterProducts(products = [], { query = '', chip = 'all' } = {}) {
  const needle = String(query || '').trim().toLowerCase();
  return products.filter((product) => {
    if (chip === 'no-3d' && product.hasModel) return false;
    if (chip === 'desks' && product.type !== 'Desk') return false;
    if (!needle) return true;
    return (
      product.sku.toLowerCase().includes(needle) || product.name.toLowerCase().includes(needle)
    );
  });
}

export function projectIdFromHash(hash = '') {
  const path = String(hash || '').replace(/^#/, '').split('?')[0];
  const match = path.match(/^\/projects\/([^/]+)$/);
  return match ? decodeURIComponent(match[1]) : null;
}

export function depthFromSize(sizeMm) {
  const parts = String(sizeMm || '').split('×').map((part) => part.trim());
  const depth = Number(parts[1]);
  return Number.isFinite(depth) ? depth : 700;
}
