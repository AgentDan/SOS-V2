export function Card({ className = 'info-card', content = '' } = {}) {
  return `<article class="${className}">${content}</article>`;
}
