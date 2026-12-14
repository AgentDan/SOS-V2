import '../catalog.css';
import { ensureCatalogTab, renderCatalogView } from '../view.js';

export function renderCatalog() {
  const search = ensureCatalogTab();
  return renderCatalogView({ search });
}
