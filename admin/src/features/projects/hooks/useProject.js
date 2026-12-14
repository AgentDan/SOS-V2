export function useProject(projects, id) {
  return (projects || []).find((project) => project.id === id) || null;
}
