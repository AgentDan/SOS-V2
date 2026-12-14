import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { sections, sectionFromHash } from './sections.js';
import { breadcrumbFor } from './router.js';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Sidebar } from './layout/Sidebar.jsx';

describe('admin menu', () => {
  it('puts Catalog first in System and does not render an empty group', () => {
    const system = sections.filter((section) => section.group === 'System');
    assert.deepEqual(
      system.map((section) => section.id),
      ['catalog', 'users', 'projects'],
    );
    assert.equal(
      sections.some((section) => section.group === 'Shop'),
      false,
    );
    assert.equal(breadcrumbFor(system[0]), 'System / Catalog');
    assert.deepEqual(sections.find((section) => section.id === 'catalog').roles, ['dev', 'admin']);

    const html = renderToStaticMarkup(
      createElement(Sidebar, { user: { login: 'dev', role: 'dev' }, page: 'catalog' }),
    );
    assert.equal(html.includes('>Shop<'), false);
    const systemAt = html.indexOf('>System<');
    const catalogAt = html.indexOf('>Catalog<');
    const usersAt = html.indexOf('>Users<');
    const projectsAt = html.indexOf('>Projects<');
    assert.ok(systemAt !== -1 && systemAt < catalogAt);
    assert.ok(catalogAt < usersAt && usersAt < projectsAt);
    assert.match(html, /aria-current="page"[\s\S]*Catalog/);
    assert.equal((html.match(/>System</g) || []).length, 1);
  });

  it('keeps Catalog active on /catalog and on addresses under it', () => {
    assert.equal(sectionFromHash('#/catalog').id, 'catalog');
    assert.equal(sectionFromHash('#/catalog?tab=types').id, 'catalog');
    assert.equal(sectionFromHash('#/catalog/desk-140').id, 'catalog');
    assert.equal(sectionFromHash('#/users').id, 'users');
    assert.equal(sectionFromHash('#/').id, 'home');
  });
});
