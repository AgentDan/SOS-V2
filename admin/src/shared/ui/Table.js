export function Table({ className = '', headHtml = '', bodyHtml = '' } = {}) {
  const classAttr = className ? ` class="${className}"` : '';
  return `<table${classAttr}><thead>${headHtml}</thead><tbody>${bodyHtml}</tbody></table>`;
}
