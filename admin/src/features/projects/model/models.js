export const MAX_MODEL_BYTES = 25 * 1024 * 1024;

export function formatFileSize(bytes) {
  const mb = Number(bytes) / (1024 * 1024);
  if (!Number.isFinite(mb)) return '';
  return `${mb.toFixed(1)} MB`;
}

export function formatSizeMm(size) {
  if (!size) return '';
  return `${size.x}×${size.y}×${size.z}`;
}

export function nameFromFile(filename) {
  const base = String(filename || '').split(/[/\\]/).pop();
  return base.replace(/\.glb$/i, '');
}

export function modelFileError(file) {
  if (!file) return 'Choose a .glb file';
  const name = String(file.name || '');
  if (!name.toLowerCase().endsWith('.glb')) return 'Choose a .glb file';
  if (file.size > MAX_MODEL_BYTES) return 'Model is too large (max 25 MB)';
  return '';
}

export function formatModelDate(iso) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${date.getDate()} ${months[date.getMonth()]} ${date.getFullYear()}`;
}
