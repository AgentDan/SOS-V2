export function clientsForProject(users, projectId) {
  return (users || []).filter((user) => (user.type || user.role) === 'client' && user.projectId === projectId);
}

export function projectNameError(name) {
  if (typeof name !== 'string' || !name.trim()) return 'Project name is required';
  if (name.trim().length > 80) return 'Project name must be 80 characters or fewer';
  return '';
}
