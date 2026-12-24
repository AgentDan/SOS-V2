const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function formatTurnTime(iso) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}, ${hours}:${minutes}`;
}

export function shortClientId(userId) {
  const value = typeof userId === 'string' ? userId : '';
  return value.slice(0, 6);
}

export function formatStepCount(count) {
  const value = Number.isInteger(count) ? count : 0;
  return `${value} steps`;
}

export function formatTurnMs(ms) {
  const value = Number.isFinite(ms) ? Math.max(0, Math.round(ms)) : 0;
  return `${value} ms`;
}

export function isCutField(value) {
  return Boolean(value) && typeof value === 'object' && value._cut === true;
}

export function mergeTurnPages(current, nextPage) {
  const previous = Array.isArray(current) ? current : [];
  const incoming = Array.isArray(nextPage?.turns) ? nextPage.turns : [];
  return {
    turns: [...previous, ...incoming],
    hasMore: nextPage?.hasMore === true,
  };
}
