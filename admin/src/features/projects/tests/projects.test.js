import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { CatalogTabs } from '../components/CatalogTabs.jsx';
import {
  filterProjects,
  nextProjectId,
  projectAbbreviation,
  projectNameError,
  selectProject,
} from '../model/project.js';

const projects = [
  { id: 'office-desks', name: 'Office Desks' },
  { id: 'home-office-pro', name: 'Home Office Pro' },
  { id: 'showroom-berlin', name: 'Showroom Berlin' },
];

describe('project name', () => {
  it('requires a name, keeps it unique ignoring case, and stops at 60 characters', () => {
    assert.equal(projectNameError('  ', projects), 'Project name is required');
    assert.equal(projectNameError('office desks', projects), 'A project with this name already exists');
    assert.equal(projectNameError('x'.repeat(61), projects), 'Project name must be 60 characters or fewer');
    assert.equal(projectNameError('Office Desks', projects, 'office-desks'), '');
    assert.equal(projectNameError('Studio Pro', projects), '');
  });
});

describe('project abbreviation', () => {
  it('uses the first letters of the first two words', () => {
    assert.equal(projectAbbreviation('Office Desks'), 'OD');
    assert.equal(projectAbbreviation('Home Office Pro'), 'HO');
    assert.equal(projectAbbreviation('Showroom Berlin'), 'SB');
    assert.equal(projectAbbreviation('Studio'), 'ST');
  });
});

describe('catalog tabs', () => {
  it('lists Products, Types, Kits and 3D models', () => {
    const html = renderToStaticMarkup(createElement(CatalogTabs, {
      counts: { products: 1, types: 2, kits: 0, models: 3 },
      section: 'products',
      onSelect() {},
    }));
    const labels = [...html.matchAll(/role="tab"[^>]*>([^<]+) <span>/g)].map((match) => match[1]);
    assert.deepEqual(labels, ['Products', 'Types', 'Kits', '3D models']);
  });
});

describe('switching projects', () => {
  it('opens the requested project, then the remembered one, then the first', () => {
    assert.equal(selectProject(projects, 'showroom-berlin', 'office-desks'), 'showroom-berlin');
    assert.equal(selectProject(projects, null, 'home-office-pro'), 'home-office-pro');
    assert.equal(selectProject(projects, 'missing', null), 'office-desks');
    assert.equal(selectProject([], 'office-desks', null), null);
  });

  it('opens the next project after delete, and the previous one when the last is deleted', () => {
    assert.equal(nextProjectId(projects, 'office-desks'), 'home-office-pro');
    assert.equal(nextProjectId(projects, 'showroom-berlin'), 'home-office-pro');
    assert.equal(nextProjectId([{ id: 'only', name: 'Only' }], 'only'), null);
  });

  it('filters the switch list and says when nothing matches', () => {
    assert.deepEqual(
      filterProjects(projects, 'berlin').map((project) => project.id),
      ['showroom-berlin'],
    );
    assert.deepEqual(filterProjects(projects, 'no-such'), []);
  });
});
