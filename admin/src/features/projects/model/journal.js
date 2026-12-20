const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function formatJournalTime(iso) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}, ${hours}:${minutes}`;
}

export function mergeJournalPages(current, nextPage) {
  const previous = Array.isArray(current) ? current : [];
  const incoming = Array.isArray(nextPage?.entries) ? nextPage.entries : [];
  return {
    entries: [...previous, ...incoming],
    hasMore: nextPage?.hasMore === true,
  };
}
