import { depthFromSize, formatChanged, nextProjectId, projectNameError } from '../model/project.js';

// Future contract. These functions still read and write memory.
// GET    /api/admin/projects
// POST   /api/admin/projects
// PATCH  /api/admin/projects/:id
// DELETE /api/admin/projects/:id
// Dev and Admin manage projects. A Client does not create or delete them.

function item(fields) {
  return {
    depthMm: depthFromSize(fields.sizeMm),
    ...fields,
  };
}

const SAMPLE = [
  {
    id: 'office-desks',
    name: 'Office Desks',
    changedLabel: 'Changed today, 18:31',
    counts: { products: 8, types: 7, kits: 3, models: 5, rooms: 2 },
    products: [
      item({ id: 'desk-140', sku: 'DESK-140', name: 'Desk 1400×700', type: 'Desk', sizeMm: '1400×700×750', hasModel: true, priceEur: 189, depthMm: 700 }),
      item({ id: 'desk-160', sku: 'DESK-160', name: 'Desk 1600×800', type: 'Desk', sizeMm: '1600×800×750', hasModel: true, priceEur: 219 }),
      item({ id: 'mon-27', sku: 'MON-27', name: 'Monitor 27"', type: 'Monitor', sizeMm: '610×180×400', hasModel: true, priceEur: 249 }),
      item({ id: 'chair-1', sku: 'CHAIR-1', name: 'Lumbar chair', type: 'Chair', sizeMm: '500×500×900', hasModel: true, priceEur: 129 }),
      item({ id: 'ped-1', sku: 'PED-1', name: 'Under-desk pedestal', type: 'Pedestal', sizeMm: '400×450×600', hasModel: true, priceEur: 99 }),
      item({ id: 'cab-1', sku: 'CAB-1', name: 'Cabinet', type: 'Cabinet', sizeMm: '600×400×1600', hasModel: true, priceEur: 159 }),
      item({ id: 'arm-3', sku: 'ARM-3', name: 'Triple monitor arm', type: 'Arm', sizeMm: '—', hasModel: false, priceEur: 79 }),
      item({ id: 'lamp-2', sku: 'LAMP-2', name: 'Remote lamp', type: 'Lamp', sizeMm: '200×200×300', hasModel: false, priceEur: 45 }),
    ],
  },
  {
    id: 'home-office-pro',
    name: 'Home Office Pro',
    changedLabel: 'Changed 3 days ago',
    counts: { products: 4, types: 4, kits: 2, models: 3, rooms: 1 },
    products: [
      item({ id: 'hdesk-1', sku: 'HDESK-1', name: 'Home desk 1200', type: 'Desk', sizeMm: '1200×600×740', hasModel: true, priceEur: 149 }),
      item({ id: 'hchair-1', sku: 'HCHAIR-1', name: 'Soft chair', type: 'Chair', sizeMm: '480×480×880', hasModel: true, priceEur: 99 }),
      item({ id: 'hlamp-1', sku: 'HLAMP-1', name: 'Warm lamp', type: 'Lamp', sizeMm: '180×180×350', hasModel: false, priceEur: 35 }),
      item({ id: 'shelf-1', sku: 'SHELF-1', name: 'Wall shelf', type: 'Shelf', sizeMm: '800×200×30', hasModel: true, priceEur: 49 }),
    ],
  },
  {
    id: 'showroom-berlin',
    name: 'Showroom Berlin',
    changedLabel: 'Changed 2 weeks ago',
    counts: { products: 5, types: 5, kits: 2, models: 4, rooms: 2 },
    products: [
      item({ id: 'sdesk-1', sku: 'SDESK-1', name: 'Showroom desk', type: 'Desk', sizeMm: '1800×900×750', hasModel: true, priceEur: 399 }),
      item({ id: 'schair-1', sku: 'SCHAIR-1', name: 'Designer chair', type: 'Chair', sizeMm: '560×560×950', hasModel: true, priceEur: 329 }),
      item({ id: 'smon-1', sku: 'SMON-1', name: 'Curved monitor', type: 'Monitor', sizeMm: '800×250×450', hasModel: true, priceEur: 599 }),
      item({ id: 'slamp-1', sku: 'SLAMP-1', name: 'Floor lamp', type: 'Lamp', sizeMm: '300×300×1700', hasModel: true, priceEur: 189 }),
      item({ id: 'scab-1', sku: 'SCAB-1', name: 'Display cabinet', type: 'Cabinet', sizeMm: '900×400×1900', hasModel: true, priceEur: 459 }),
    ],
  },
];

let projects = structuredClone(SAMPLE);
let rememberedId = projects[0]?.id || null;
let sequence = 1;

function clone(value) {
  return structuredClone(value);
}

function fail(message) {
  const error = new Error(message);
  error.status = 400;
  return error;
}

export function resetProjects() {
  projects = structuredClone(SAMPLE);
  rememberedId = projects[0]?.id || null;
  sequence = 1;
}

export async function listProjects() {
  return { projects: clone(projects), currentId: rememberedId };
}

export async function rememberProject(id) {
  if (projects.some((project) => project.id === id)) rememberedId = id;
  return rememberedId;
}

export async function createProject({ name, copyFromId }) {
  const error = projectNameError(name, projects);
  if (error) throw fail(error);
  const source = copyFromId ? projects.find((project) => project.id === copyFromId) : null;
  if (copyFromId && !source) throw fail('Choose a project to copy');
  const created = {
    id: `project-${sequence++}`,
    name: name.trim(),
    changedLabel: formatChanged(new Date()),
    counts: source
      ? clone(source.counts)
      : { products: 0, types: 0, kits: 0, models: 0, rooms: 0 },
    products: source ? clone(source.products) : [],
  };
  if (!source) created.counts.products = 0;
  else created.counts.products = created.products.length;
  projects = [...projects, created];
  rememberedId = created.id;
  return clone(created);
}

export async function renameProject(id, name) {
  const error = projectNameError(name, projects, id);
  if (error) throw fail(error);
  const current = projects.find((project) => project.id === id);
  if (!current) throw fail('Project not found');
  current.name = name.trim();
  current.changedLabel = formatChanged(new Date());
  rememberedId = id;
  return clone(current);
}

export async function deleteProject(id) {
  const nextId = nextProjectId(projects, id);
  projects = projects.filter((project) => project.id !== id);
  rememberedId = nextId;
  return { currentId: nextId, projects: clone(projects) };
}

export async function updateProduct(projectId, productId, patch) {
  const project = projects.find((item) => item.id === projectId);
  if (!project) throw fail('Project not found');
  const product = project.products.find((item) => item.id === productId);
  if (!product) throw fail('Product not found');
  if (patch.depthMm != null) {
    const depth = Number(patch.depthMm);
    if (!Number.isFinite(depth) || depth < 0) throw fail('Depth must be a number');
    product.depthMm = depth;
  }
  project.changedLabel = formatChanged(new Date());
  rememberedId = projectId;
  return clone(product);
}
