const COLOR = /^#[0-9a-fA-F]{6}$/;
const LIGHT_TYPES = new Set(['point', 'spot', 'directional']);
const MAX_EXTRAS = 8;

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

function fail(message, field) {
  const error = new Error(message);
  error.code = 'BAD_SETTINGS';
  error.field = field;
  throw error;
}

function asNumber(value, field, min, max) {
  const next = Number(value);
  if (!Number.isFinite(next) || next < min || next > max) {
    fail(`${field} must be between ${min} and ${max}`, field);
  }
  return next;
}

function asColor(value, field) {
  if (typeof value !== 'string' || !COLOR.test(value)) {
    fail(`${field} must be a hex color`, field);
  }
  return value.toLowerCase();
}

function asVec3(value, field) {
  if (!value || typeof value !== 'object') fail(`${field} is required`, field);
  return {
    x: asNumber(value.x, `${field}.x`, -50, 50),
    y: asNumber(value.y, `${field}.y`, -50, 50),
    z: asNumber(value.z, `${field}.z`, -50, 50),
  };
}

function asBoolean(value, field) {
  if (typeof value !== 'boolean') fail(`${field} must be true or false`, field);
  return value;
}

function readVec3(value, fallback) {
  if (!value || typeof value !== 'object') return { ...fallback };
  const next = {
    x: Number(value.x),
    y: Number(value.y),
    z: Number(value.z),
  };
  if (![next.x, next.y, next.z].every(Number.isFinite)) return { ...fallback };
  return next;
}

function readColor(value, fallback) {
  return typeof value === 'string' && COLOR.test(value) ? value.toLowerCase() : fallback;
}

function readNumber(value, fallback, min, max) {
  const next = Number(value);
  if (!Number.isFinite(next)) return fallback;
  return Math.min(max, Math.max(min, next));
}

function readExtra(item, index) {
  const fallback = defaultExtra(index);
  if (!item || typeof item !== 'object') return fallback;
  const type = LIGHT_TYPES.has(item.type) ? item.type : fallback.type;
  const extra = {
    id: typeof item.id === 'string' && item.id.trim() ? item.id.trim() : fallback.id,
    type,
    color: readColor(item.color, fallback.color),
    intensity: readNumber(item.intensity, fallback.intensity, 0, 4),
    position: readVec3(item.position, fallback.position),
    castShadow: item.castShadow === true,
  };
  if (type === 'spot' || type === 'directional') {
    extra.target = readVec3(item.target, fallback.target);
  }
  if (type === 'spot') {
    extra.angle = readNumber(item.angle, fallback.angle, 0.1, Math.PI / 2);
  }
  return extra;
}

export function defaultExtra(index = 0) {
  return {
    id: `light-${index + 1}`,
    type: 'point',
    color: '#ffffff',
    intensity: 1,
    position: { x: 0, y: 2.4, z: 0 },
    target: { x: 0, y: 0, z: 0 },
    angle: Math.PI / 6,
    castShadow: false,
  };
}

export function normalizeLighting(input) {
  const defaults = defaultLighting();
  if (!input || typeof input !== 'object') return defaults;
  const extras = Array.isArray(input.extras) ? input.extras.slice(0, MAX_EXTRAS) : [];
  return {
    ambient: {
      color: readColor(input.ambient?.color, defaults.ambient.color),
      intensity: readNumber(input.ambient?.intensity, defaults.ambient.intensity, 0, 2),
    },
    sun: {
      color: readColor(input.sun?.color, defaults.sun.color),
      intensity: readNumber(input.sun?.intensity, defaults.sun.intensity, 0, 4),
      position: readVec3(input.sun?.position, defaults.sun.position),
      target: readVec3(input.sun?.target, defaults.sun.target),
      castShadow: input.sun?.castShadow !== false,
    },
    extras: extras.map((item, index) => readExtra(item, index)),
  };
}

export function normalizeSurroundings(input) {
  const defaults = defaultSurroundings();
  if (!input || typeof input !== 'object') return defaults;
  return {
    background: readColor(input.background, defaults.background),
    exposure: readNumber(input.exposure, defaults.exposure, 0.2, 2.5),
    environmentIntensity: readNumber(input.environmentIntensity, defaults.environmentIntensity, 0, 2),
  };
}

function parseExtra(item, index) {
  if (!item || typeof item !== 'object') fail('Each extra light must be an object', `lighting.extras.${index}`);
  const type = typeof item.type === 'string' ? item.type : '';
  if (!LIGHT_TYPES.has(type)) fail('Light type must be point, spot or directional', `lighting.extras.${index}.type`);
  const extra = {
    id: typeof item.id === 'string' && item.id.trim() ? item.id.trim().slice(0, 40) : `light-${index + 1}`,
    type,
    color: asColor(item.color, `lighting.extras.${index}.color`),
    intensity: asNumber(item.intensity, `lighting.extras.${index}.intensity`, 0, 4),
    position: asVec3(item.position, `lighting.extras.${index}.position`),
    castShadow: item.castShadow === undefined ? false : asBoolean(item.castShadow, `lighting.extras.${index}.castShadow`),
  };
  if (type === 'spot' || type === 'directional') {
    extra.target = asVec3(item.target || { x: 0, y: 0, z: 0 }, `lighting.extras.${index}.target`);
  }
  if (type === 'spot') {
    extra.angle = asNumber(item.angle ?? Math.PI / 6, `lighting.extras.${index}.angle`, 0.1, Math.PI / 2);
  }
  return extra;
}

export function parseLighting(input) {
  if (!input || typeof input !== 'object') fail('Lighting is required', 'lighting');
  if (!Array.isArray(input.extras)) fail('Extra lights must be a list', 'lighting.extras');
  if (input.extras.length > MAX_EXTRAS) fail(`Use at most ${MAX_EXTRAS} extra lights`, 'lighting.extras');
  return {
    ambient: {
      color: asColor(input.ambient?.color, 'lighting.ambient.color'),
      intensity: asNumber(input.ambient?.intensity, 'lighting.ambient.intensity', 0, 2),
    },
    sun: {
      color: asColor(input.sun?.color, 'lighting.sun.color'),
      intensity: asNumber(input.sun?.intensity, 'lighting.sun.intensity', 0, 4),
      position: asVec3(input.sun?.position, 'lighting.sun.position'),
      target: asVec3(input.sun?.target, 'lighting.sun.target'),
      castShadow: asBoolean(input.sun?.castShadow, 'lighting.sun.castShadow'),
    },
    extras: input.extras.map((item, index) => parseExtra(item, index)),
  };
}

export function parseSurroundings(input) {
  if (!input || typeof input !== 'object') fail('Surroundings are required', 'surroundings');
  return {
    background: asColor(input.background, 'surroundings.background'),
    exposure: asNumber(input.exposure, 'surroundings.exposure', 0.2, 2.5),
    environmentIntensity: asNumber(input.environmentIntensity, 'surroundings.environmentIntensity', 0, 2),
  };
}
