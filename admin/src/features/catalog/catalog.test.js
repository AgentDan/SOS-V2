import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { openCatalog } from './model.js';
import { renderCatalogView } from './view.js';

describe('catalog page', () => {
  it('renders the products table with Products selected and does not redirect', () => {
    const opened = openCatalog({ hash: '#/catalog', search: '' });
    assert.equal(opened.page, 'catalog');
    assert.equal(opened.tab, 'products');
    assert.equal(opened.redirect, null);

    const html = renderCatalogView({ search: '' });
    assert.match(html, /<h1[^>]*>Catalog<\/h1>/);
    assert.match(html, /aria-current="page">Products</);
    assert.match(html, /<th scope="col"[^>]*>Product<\/th>/);
    assert.match(html, /<th scope="col"[^>]*>Type<\/th>/);
    assert.match(html, /<th scope="col"[^>]*>Size mm<\/th>/);
    assert.match(html, /<th scope="col"[^>]*>3D<\/th>/);
    assert.match(html, /<th scope="col"[^>]*>Price<\/th>/);
    assert.match(html, /DESK-140/);
    assert.match(html, /\+ Add product/);
    assert.equal(html.includes('Coming soon'), false);
    assert.equal(html.includes('http-equiv'), false);
    assert.equal(openCatalog({ hash: '#/catalog', search: '?tab=products' }).redirect, null);
  });

  it('keeps the products table for the products tab and shows Coming soon on the other tabs', () => {
    const products = renderCatalogView({ search: '?tab=products' });
    assert.match(products, /<table/);
    assert.match(products, /aria-current="page">Products</);

    for (const tab of ['types', 'kits', 'models']) {
      const html = renderCatalogView({ search: `?tab=${tab}` });
      assert.match(html, /Coming soon/);
      assert.equal(html.includes('<table'), false);
      assert.equal(openCatalog({ hash: '#/catalog', search: `?tab=${tab}` }).redirect, null);
    }
  });

  it('filters the sample rows from the address without leaving the catalog', () => {
    const html = renderCatalogView({ search: '?tab=products&type=Chair' });
    assert.match(html, /Lumbar/);
    assert.equal(html.includes('DESK-140'), false);
    assert.equal(openCatalog({ hash: '#/catalog/desk-140', search: '?tab=products' }).page, 'catalog');
    assert.equal(openCatalog({ hash: '#/catalog/desk-140', search: '?tab=products' }).redirect, null);
  });
});
