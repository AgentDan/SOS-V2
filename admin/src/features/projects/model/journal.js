const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const RESULT_LABELS = {
  active: 'In progress',
  finished: 'Finished',
  restarted: 'Restarted',
  abandoned: 'Abandoned',
};

export function formatJournalTime(iso) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}, ${hours}:${minutes}`;
}

export function resultLabel(status) {
  return RESULT_LABELS[status] || '';
}

export function mergeJournalPages(current, nextPage) {
  const previous = Array.isArray(current) ? current : [];
  const incoming = Array.isArray(nextPage?.conversations) ? nextPage.conversations : [];
  return {
    conversations: [...previous, ...incoming],
    hasMore: nextPage?.hasMore === true,
  };
}

export function understoodLabel(value) {
  if (value === true) return 'Understood';
  if (value === false) return 'Not understood';
  return 'Waiting';
}

export function inputLabel(value) {
  if (value === 'button' || value === 'text') return value;
  return '';
}
