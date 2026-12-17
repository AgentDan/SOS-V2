export function typeNameError(name) {
  if (typeof name !== 'string' || !name.trim()) return 'Type name is required';
  if (name.trim().length > 40) return 'Type name must be 40 characters or fewer';
  return '';
}
