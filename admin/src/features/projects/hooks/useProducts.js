import { filterProducts } from '../model/project.js';

export function useProducts(project, options) {
  if (!project) return [];
  return filterProducts(project.products, options);
}
