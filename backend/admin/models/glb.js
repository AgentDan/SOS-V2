const IDENTITY = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];

function fail(message, code) {
  const error = new Error(message);
  error.code = code;
  throw error;
}

function badGlb() {
  fail('Not a GLB file', 'BAD_GLB');
}

function multiply(a, b) {
  const out = new Array(16);
  for (let col = 0; col < 4; col += 1) {
    for (let row = 0; row < 4; row += 1) {
      out[col * 4 + row] = a[row] * b[col * 4]
        + a[4 + row] * b[col * 4 + 1]
        + a[8 + row] * b[col * 4 + 2]
        + a[12 + row] * b[col * 4 + 3];
    }
  }
  return out;
}

function translation(v) {
  return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, v[0], v[1], v[2], 1];
}

function scaling(v) {
  return [v[0], 0, 0, 0, 0, v[1], 0, 0, 0, 0, v[2], 0, 0, 0, 0, 1];
}

function rotation(q) {
  const [x, y, z, w] = q;
  const xx = x * x;
  const yy = y * y;
  const zz = z * z;
  const xy = x * y;
  const xz = x * z;
  const yz = y * z;
  const wx = w * x;
  const wy = w * y;
  const wz = w * z;
  return [
    1 - 2 * (yy + zz), 2 * (xy + wz), 2 * (xz - wy), 0,
    2 * (xy - wz), 1 - 2 * (xx + zz), 2 * (yz + wx), 0,
    2 * (xz + wy), 2 * (yz - wx), 1 - 2 * (xx + yy), 0,
    0, 0, 0, 1,
  ];
}

function vec3(value, fallback) {
  if (!Array.isArray(value) || value.length < 3) return fallback;
  const next = [Number(value[0]), Number(value[1]), Number(value[2])];
  if (!next.every(Number.isFinite)) return fallback;
  return next;
}

function quaternion(value) {
  if (!Array.isArray(value) || value.length < 4) return [0, 0, 0, 1];
  const next = [Number(value[0]), Number(value[1]), Number(value[2]), Number(value[3])];
  if (!next.every(Number.isFinite)) return [0, 0, 0, 1];
  return next;
}

function localMatrix(node) {
  if (Array.isArray(node.matrix) && node.matrix.length >= 16) {
    const matrix = node.matrix.slice(0, 16).map(Number);
    if (matrix.every(Number.isFinite)) return matrix;
  }
  const move = vec3(node.translation, [0, 0, 0]);
  const turn = quaternion(node.rotation);
  const size = vec3(node.scale, [1, 1, 1]);
  return multiply(multiply(translation(move), rotation(turn)), scaling(size));
}

function transform(matrix, x, y, z) {
  return [
    matrix[0] * x + matrix[4] * y + matrix[8] * z + matrix[12],
    matrix[1] * x + matrix[5] * y + matrix[9] * z + matrix[13],
    matrix[2] * x + matrix[6] * y + matrix[10] * z + matrix[14],
  ];
}

function readJson(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 20) badGlb();
  if (buffer.toString('utf8', 0, 4) !== 'glTF') badGlb();
  if (buffer.readUInt32LE(4) !== 2) badGlb();
  if (buffer.readUInt32LE(8) !== buffer.length) badGlb();
  const chunkLength = buffer.readUInt32LE(12);
  const chunkType = buffer.readUInt32LE(16);
  if (chunkType !== 0x4e4f534a) badGlb();
  const start = 20;
  const end = start + chunkLength;
  if (chunkLength < 0 || end > buffer.length) badGlb();
  try {
    return JSON.parse(buffer.toString('utf8', start, end).replace(/\s+$/, ''));
  } catch {
    badGlb();
  }
  return null;
}

export function readGlbSize(buffer) {
  const json = readJson(buffer);
  if (!json || typeof json !== 'object') badGlb();

  let found = false;
  let minX = Infinity;
  let minY = Infinity;
  let minZ = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let maxZ = -Infinity;

  function addBox(min, max, world) {
    for (const x of [min[0], max[0]]) {
      for (const y of [min[1], max[1]]) {
        for (const z of [min[2], max[2]]) {
          const point = transform(world, x, y, z);
          found = true;
          if (point[0] < minX) minX = point[0];
          if (point[1] < minY) minY = point[1];
          if (point[2] < minZ) minZ = point[2];
          if (point[0] > maxX) maxX = point[0];
          if (point[1] > maxY) maxY = point[1];
          if (point[2] > maxZ) maxZ = point[2];
        }
      }
    }
  }

  function addMesh(meshIndex, world) {
    const mesh = json.meshes?.[meshIndex];
    if (!mesh || !Array.isArray(mesh.primitives)) return;
    for (const primitive of mesh.primitives) {
      const accessorIndex = primitive?.attributes?.POSITION;
      if (accessorIndex == null) continue;
      const accessor = json.accessors?.[accessorIndex];
      const min = vec3(accessor?.min, null);
      const max = vec3(accessor?.max, null);
      if (!min || !max) continue;
      addBox(min, max, world);
    }
  }

  function walk(index, parent, seen) {
    if (!Number.isInteger(index) || index < 0 || seen.has(index)) return;
    const node = json.nodes?.[index];
    if (!node || typeof node !== 'object') return;
    seen.add(index);
    if (typeof node.name === 'string' && node.name.startsWith('COL_')) return;
    const world = multiply(parent, localMatrix(node));
    if (node.mesh != null) addMesh(node.mesh, world);
    const children = Array.isArray(node.children) ? node.children : [];
    for (const child of children) walk(child, world, seen);
  }

  const sceneIndex = Number.isInteger(json.scene) ? json.scene : 0;
  const roots = Array.isArray(json.scenes?.[sceneIndex]?.nodes) ? json.scenes[sceneIndex].nodes : [];
  const seen = new Set();
  for (const root of roots) walk(root, IDENTITY, seen);
  if (!found) fail('Model has no geometry', 'NO_GEOMETRY');

  return {
    x: Math.round((maxX - minX) * 1000),
    y: Math.round((maxY - minY) * 1000),
    z: Math.round((maxZ - minZ) * 1000),
  };
}
