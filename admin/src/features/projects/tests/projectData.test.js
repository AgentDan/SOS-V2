import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  countForSection,
  DATA_SECTIONS,
  displayTitle,
  EMPTY_MARK,
  filterDataRecords,
  formatDataDate,
  formatDataPrice,
  isHiddenField,
  langRows,
  lookupName,
  NO_TRANSLATION,
  openTarget,
  priceFromCents,
  projectDataClients,
  recordFields,
  recordsForSection,
} from '../model/projectData.js';

const types = [
  { id: 'desk', name: 'Desk', productCount: 1 },
  { id: 'light', name: 'Light', productCount: 0 },
];

const products = [
  {
    id: 'p1',
    sku: 'DESK-1',
    name: { ru: 'Дубовый стол', en: 'Oak desk', sr: '' },
    typeId: 'desk',
    type: { id: 'desk', name: 'Desk' },
    priceEur: 189.5,
    modelId: 'm1',
    model: { id: 'm1', name: 'Oak desk model', sizeMm: { x: 1400, y: 750, z: 700 } },
    createdAt: '2026-12-20T10:05:00.000Z',
  },
  {
    id: 'p2',
    sku: 'LAMP',
    name: { ru: 'Лампа', en: '', sr: '' },
    typeId: 'light',
    priceCents: 1250,
    modelId: null,
  },
];

const questions = [
  {
    id: 'Q-01',
    text: { ru: 'Для кого?', en: 'Who is it for?', sr: '' },
    answers: [
      {
        id: 'self',
        label: { ru: 'Для себя', en: 'For myself', sr: '' },
        productId: 'p1',
        next: 'END',
      },
    ],
  },
];

describe('project data sections', () => {
  it('lists Data sections after the Hub groups and keeps Turns without a count', () => {
    assert.deepEqual(
      DATA_SECTIONS.map((section) => section.id),
      ['types', 'products', 'models', 'questions', 'environment', 'clients', 'answers', 'conversations', 'turns'],
    );
    assert.equal(DATA_SECTIONS.find((section) => section.id === 'turns').hasCount, false);
    assert.equal(countForSection('turns', { turns: [{ id: 't1' }] }), null);
    assert.deepEqual(openTarget('types'), { tab: 'catalog', section: 'types' });
    assert.deepEqual(openTarget('questions'), { tab: 'dialogue', section: null });
    assert.deepEqual(openTarget('environment'), { tab: 'placement', section: null });
    assert.equal(openTarget('clients'), null);
    assert.deepEqual(openTarget('turns'), { tab: 'hub', section: null });
  });
});

describe('project data clients and search', () => {
  it('keeps only clients of this project', () => {
    const users = [
      { id: 'c1', login: 'ann', role: 'client', projectId: 'p-a' },
      { id: 'c2', login: 'bob', type: 'client', projectId: 'p-b' },
      { id: 'a1', login: 'boss', role: 'admin', projectId: 'p-a' },
      { id: 'd1', login: 'dev', role: 'dev', projectId: null },
    ];
    assert.deepEqual(projectDataClients(users, 'p-a').map((user) => user.id), ['c1']);
    assert.deepEqual(
      recordsForSection('clients', { users }, { projectId: 'p-a' }).map((user) => user.login),
      ['ann'],
    );
  });

  it('searches records by the visible name', () => {
    assert.deepEqual(filterDataRecords(types, 'lig', 'types').map((item) => item.id), ['light']);
    assert.deepEqual(filterDataRecords(products, 'дуб', 'products').map((item) => item.id), ['p1']);
    assert.deepEqual(filterDataRecords(products, 'oak', 'products').map((item) => item.id), ['p1']);
    assert.equal(filterDataRecords(products, 'missing', 'products').length, 0);
    assert.equal(displayTitle('products', products[0]), 'Дубовый стол');
  });
});

describe('project data field display', () => {
  it('shows every language and marks an empty one as missing', () => {
    const rows = langRows({ ru: 'Стол', en: '', sr: 'Sto' });
    assert.deepEqual(rows.map((row) => row.badge), ['RU', 'EN', 'SR']);
    assert.equal(rows[0].text, 'Стол');
    assert.equal(rows[1].text, NO_TRANSLATION);
    assert.equal(rows[1].missing, true);
    assert.equal(rows[2].text, 'Sto');
  });

  it('turns cents into ordinary prices and formats dates', () => {
    assert.equal(priceFromCents(18950), 189.5);
    assert.equal(formatDataPrice({ priceEur: 189.5 }), '189.5');
    assert.equal(formatDataPrice({ priceCents: 1250 }), '12.5');
    assert.equal(formatDataPrice({}), EMPTY_MARK);
    const label = formatDataDate('2026-12-20T10:05:00.000Z');
    assert.match(label, /2026/);
    assert.match(label, /\d{2}:\d{2}$/);
    assert.equal(formatDataDate(''), EMPTY_MARK);
    assert.equal(formatDataDate('not-a-date'), EMPTY_MARK);
  });

  it('shows linked ids as names and hides secrets', () => {
    assert.equal(lookupName('types', 'desk', { types }), 'Desk');
    assert.equal(lookupName('products', 'p1', { products }), 'Дубовый стол');
    assert.equal(isHiddenField('passwordHash'), true);
    assert.equal(isHiddenField('fileHash'), true);
    assert.equal(isHiddenField('session'), true);
    assert.equal(isHiddenField('sku'), false);

    const fields = recordFields('products', {
      ...products[0],
      password: 'secret',
      fileHash: 'abc',
      session: 'xyz',
    }, { types, products, models: [{ id: 'm1', name: 'Oak desk model' }] });

    assert.equal(fields.some((field) => /password|hash|session/i.test(field.label)), false);
    const type = fields.find((field) => field.label === 'Type');
    assert.equal(type.value, 'Desk');
    assert.equal(type.id, 'desk');
    const model = fields.find((field) => field.label === 'Model');
    assert.equal(model.value, 'Oak desk model');
    assert.equal(model.id, 'm1');
    assert.equal(fields.filter((field) => field.label === 'Model').length, 1);
    assert.equal(fields.find((field) => field.label === 'Price').value, '189.5');
    const name = fields.find((field) => field.label === 'Name');
    assert.equal(name.kind, 'langs');
    assert.equal(name.langs.find((row) => row.lang === 'sr').text, NO_TRANSLATION);
    assert.equal(fields.find((field) => field.label === 'Created').value.includes('2026'), true);
  });

  it('shows question answers with product names and empty marks', () => {
    const fields = recordFields('questions', questions[0], { products, questions });
    const product = fields.find((field) => field.label.includes('Product'));
    assert.equal(product.value, 'Дубовый стол');
    assert.equal(product.id, 'p1');
    const withNeeds = recordFields('questions', {
      ...questions[0],
      answers: [{
        ...questions[0].answers[0],
        needs: [{ key: 'monitor.arm', op: '=', value: 2, level: 'high' }],
      }],
    }, {
      products,
      questions,
      needKeys: [{ key: 'monitor.arm', label: 'Кронштейны', unit: 'шт', valueType: 'number' }],
    });
    assert.equal(
      withNeeds.find((field) => field.label === 'Answers self · Потребности').value,
      'Кронштейны = 2 шт · high',
    );
    const emptyProduct = recordFields('products', { id: 'x', sku: '', name: { ru: '', en: '', sr: '' } }, {});
    assert.equal(emptyProduct.find((field) => field.label === 'SKU').value, EMPTY_MARK);
    const typeFields = recordFields('types', { id: 'desk', name: 'Desk', productCount: 1 }, {});
    assert.equal(typeFields.find((field) => field.label === 'Name').kind, 'text');
    assert.equal(typeFields.find((field) => field.label === 'Name').value, 'Desk');
  });
});

describe('project data counts', () => {
  it('counts lists, environment, clients and journal summary', () => {
    assert.equal(countForSection('types', { types }), 2);
    assert.equal(countForSection('products', { products }), 2);
    assert.equal(countForSection('questions', { questions }), 1);
    assert.equal(countForSection('environment', { environment: { originalFileName: 'room.glb' } }), 1);
    assert.equal(countForSection('conversations', { total: 7, finished: 2 }), 7);
    assert.equal(
      countForSection('clients', { users: [
        { id: 'c1', role: 'client', projectId: 'p1' },
        { id: 'c2', role: 'client', projectId: 'p2' },
      ] }, { projectId: 'p1' }),
      1,
    );
    assert.equal(countForSection('answers', { steps: [{ questionId: 'Q-01' }] }, { clientId: '' }), null);
    assert.equal(
      countForSection('answers', { steps: [{ questionId: 'Q-01' }, { questionId: 'Q-02' }] }, { clientId: 'c1' }),
      2,
    );
  });
});
