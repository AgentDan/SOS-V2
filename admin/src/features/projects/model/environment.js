export const MAX_ENVIRONMENT_BYTES = 25 * 1024 * 1024;

export function formatEnvironmentSize(sizeMm) {
  if (!sizeMm) return '';
  const x = Number(sizeMm.x);
  const y = Number(sizeMm.y);
  const z = Number(sizeMm.z);
  if (![x, y, z].every(Number.isFinite)) return '';
  return `${x} × ${y} × ${z} mm`;
}

export function formatEnvironmentFileSize(bytes) {
  const mb = Number(bytes) / (1024 * 1024);
  if (!Number.isFinite(mb)) return '';
  return `${mb.toFixed(1)} MB`;
}

export function formatEnvironmentDate(iso) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${date.getDate()} ${months[date.getMonth()]} ${date.getFullYear()}`;
}

export function environmentFileError(file) {
  if (!file) return 'Choose a .glb file';
  const name = String(file.name || '');
  if (!name.toLowerCase().endsWith('.glb')) return 'Choose a .glb file';
  if (file.size > MAX_ENVIRONMENT_BYTES) return 'Model is too large (max 25 MB)';
  return '';
}

export function defaultLighting() {
  return {
    ambient: { color: '#fff8f2', intensity: 0.92 },
    sun: {
      color: '#ffffff',
      intensity: 0.72,
      position: { x: 0.7, y: 5.4, z: 3.4 },
      target: { x: 0, y: 0.8, z: -0.4 },
      castShadow: true,
    },
    extras: [],
  };
}

export function defaultSurroundings() {
  return {
    background: '#e7eef3',
    exposure: 1,
    environmentIntensity: 1,
  };
}

export function defaultExtraLight(index = 0) {
  return {
    id: `light-${Date.now()}-${index}`,
    type: 'point',
    color: '#ffffff',
    intensity: 1,
    position: { x: 0, y: 2.4, z: 0 },
    target: { x: 0, y: 0, z: 0 },
    angle: Math.PI / 6,
    castShadow: false,
  };
}

export function cloneLighting(lighting) {
  const source = lighting || defaultLighting();
  return {
    ambient: { ...source.ambient },
    sun: {
      ...source.sun,
      position: { ...source.sun.position },
      target: { ...source.sun.target },
    },
    extras: (source.extras || []).map((item) => ({
      ...item,
      position: { ...item.position },
      target: item.target ? { ...item.target } : { x: 0, y: 0, z: 0 },
    })),
  };
}

export function cloneSurroundings(surroundings) {
  return { ...(surroundings || defaultSurroundings()) };
}

export function environmentUploadedLabel(environment) {
  if (!environment) return '';
  const who = environment.uploadedBy || '';
  const date = formatEnvironmentDate(environment.updatedAt);
  if (who && date) return `Uploaded by ${who} · ${date}`;
  if (who) return `Uploaded by ${who}`;
  return date;
}
