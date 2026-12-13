export function Select({ name = '', optionsHtml = '', className = '' } = {}) {
  const nameAttr = name ? ` name="${name}"` : '';
  const classAttr = className ? ` class="${className}"` : '';
  return `<select${nameAttr}${classAttr}>${optionsHtml}</select>`;
}
