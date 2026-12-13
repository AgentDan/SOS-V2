export function Button({ label, type = 'button', className = '', id = '' } = {}) {
  const idAttr = id ? ` id="${id}"` : '';
  const classAttr = className ? ` class="${className}"` : '';
  return `<button type="${type}"${idAttr}${classAttr}>${label}</button>`;
}
