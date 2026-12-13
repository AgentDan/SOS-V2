export function Input({ id = '', name = '', type = 'text', className = '' } = {}) {
  const idAttr = id ? ` id="${id}"` : '';
  const nameAttr = name ? ` name="${name}"` : '';
  const classAttr = className ? ` class="${className}"` : '';
  return `<input${idAttr}${nameAttr} type="${type}"${classAttr} />`;
}
