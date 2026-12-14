import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { CatalogView } from './CatalogView.jsx';

export { ensureCatalogTab } from './ensureTab.js';

export function renderCatalogView(props = {}) {
  return renderToStaticMarkup(createElement(CatalogView, props));
}
