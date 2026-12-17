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
      ['catalog', 'users', 'projects', 'ai'],
    );
    assert.equal(
      sections.some((section) => section.group === 'Shop'),
      false,
    );
    assert.equal(breadcrumbFor(system[0]), 'System / Catalog');
    assert.deepEqual(sections.find((section) => section.id === 'catalog').roles, ['dev', 'admin']);
    assert.equal(sections.find((section) => section.id === 'users').rail, true);
    assert.equal(sections.find((section) => section.id === 'projects').rail, true);
    assert.equal(sections.find((section) => section.id === 'ai').rail, true);
    assert.deepEqual(sections.find((section) => section.id === 'ai').roles, ['dev', 'admin']);
    assert.equal(sections.find((section) => section.id === 'ai').path, '#/ai');
    assert.deepEqual(
      sections.filter((section) => section.rail).map((section) => section.id),
      ['users', 'projects', 'ai'],
    );

    const html = renderToStaticMarkup(
      createElement(Sidebar, { page: 'projects', icons: { users: '', projects: '' } }),
    );
    assert.equal(html.includes('>Shop<'), false);
    assert.equal(html.includes('>System<'), false);
    assert.equal(html.includes('>Catalog<'), false);
    assert.equal(html.includes('>Home<'), false);
    const usersAt = html.indexOf('>Users<');
    const projectsAt = html.indexOf('>Projects<');
    const aiAt = html.indexOf('>AI<');
    assert.ok(usersAt !== -1 && projectsAt !== -1 && aiAt !== -1 && usersAt < projectsAt && projectsAt < aiAt);
    assert.match(html, /aria-current="page"[\s\S]*Projects/);
    assert.equal(html.includes('Log out'), false);
  });

  it('keeps Catalog active on /catalog and on addresses under it', () => {
    assert.equal(sectionFromHash('#/catalog').id, 'catalog');
    assert.equal(sectionFromHash('#/catalog?tab=types').id, 'catalog');
    assert.equal(sectionFromHash('#/catalog/desk-140').id, 'catalog');
    assert.equal(sectionFromHash('#/users').id, 'users');
    assert.equal(sectionFromHash('#/ai').id, 'ai');
    assert.equal(sectionFromHash('#/').id, 'home');
  });
});
