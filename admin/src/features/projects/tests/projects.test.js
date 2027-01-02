import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { CatalogTabs } from '../components/CatalogTabs.jsx';
import { ProjectHeader } from '../components/ProjectHeader.jsx';
import {
  exportFileName,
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
  it('lists Products and Types', () => {
    const html = renderToStaticMarkup(createElement(CatalogTabs, {
      counts: { products: 1, types: 2 },
      section: 'products',
      onSelect() {},
    }));
    const labels = [...html.matchAll(/role="tab"[^>]*>([^<]+)/g)].map((match) => match[1].replace(/<span[\s\S]*$/, '').trim());
    assert.deepEqual(labels, ['Products', 'Types', 'Environment']);
    assert.equal(html.includes('Environment</button>') || /Environment<\/button>/.test(html), true);
    assert.equal(/>Environment<span/.test(html), false);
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

describe('project file names', () => {
  it('turns a project name into a download file name', () => {
    assert.equal(exportFileName('Office Desks'), 'Office-Desks.json');
    assert.equal(exportFileName('a/b'), 'ab.json');
    assert.equal(exportFileName(''), 'project.json');
  });
});

describe('project header actions', () => {
  it('shows the project actions menu button', () => {
    const html = renderToStaticMarkup(createElement(ProjectHeader, {
      project: { id: 'office-desks', name: 'Office Desks', changedLabel: 'Created' },
      projects,
      renaming: false,
      renameValue: '',
      renameError: '',
      switcherOpen: false,
      switcherQuery: '',
      onToggleSwitcher() {},
      onSwitcherQuery() {},
      onSwitch() {},
      onRenameValue() {},
      onRenameSubmit() {},
      onRenameCancel() {},
      onNew() {},
      onLoad() {},
      onExport() {},
      onRename() {},
      onDelete() {},
    }));
    assert.match(html, /aria-label="Project actions"/);
    assert.match(html, /aria-haspopup="menu"/);
    assert.match(html, /Office Desks/);
    assert.equal(html.includes('>Project<'), false);
    assert.equal(html.includes('Created'), false);
  });
});
