import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  allTexts,
  asTexts,
  missingLangs,
  pick,
  readLang,
  readTexts,
} from './texts.js';

describe('i18n texts', () => {
  it('treats a plain string as Russian and leaves the other languages empty', () => {
    assert.deepEqual(asTexts('Для кого?'), { ru: 'Для кого?', en: '', sr: '' });
  });

  it('turns garbage into three empty strings', () => {
    assert.deepEqual(asTexts(null), { ru: '', en: '', sr: '' });
    assert.deepEqual(asTexts(12), { ru: '', en: '', sr: '' });
    assert.deepEqual(asTexts(['x']), { ru: '', en: '', sr: '' });
    assert.deepEqual(asTexts({ ru: 1, en: 'Hi', sr: null }), { ru: '', en: 'Hi', sr: '' });
  });

  it('picks the requested language and falls back to Russian', () => {
    const map = { ru: 'Стол', en: 'Table', sr: '' };
    assert.equal(pick(map, 'en'), 'Table');
    assert.equal(pick(map, 'sr'), 'Стол');
    assert.equal(pick({ ru: '', en: 'Table', sr: '' }, 'sr'), 'Table');
    assert.equal(pick({ ru: '', en: '', sr: '' }, 'en'), '');
    assert.equal(pick(map, 'de'), 'Стол');
  });

  it('reads only ru, en and sr', () => {
    assert.equal(readLang('SR'), 'sr');
    assert.equal(readLang('de'), 'ru');
    assert.equal(readLang(''), 'ru');
  });

  it('requires every language when required is true', () => {
    assert.deepEqual(
      readTexts({ ru: '  Я  ', en: 'Me', sr: 'Ja' }, {
        field: 'text',
        label: 'Question text',
        max: 300,
        required: true,
      }),
      { ru: 'Я', en: 'Me', sr: 'Ja' },
    );
    assert.throws(
      () => readTexts({ ru: 'Я', en: 'Me', sr: '' }, {
        field: 'text',
        label: 'Question text',
        max: 300,
        required: true,
      }),
      (err) => {
        assert.equal(err.code, 'FIELD');
        assert.equal(err.field, 'text.sr');
        assert.equal(err.message, 'Question text is required in all 3 languages');
        return true;
      },
    );
  });

  it('allows an optional field to be empty or filled in all languages', () => {
    assert.deepEqual(
      readTexts({ ru: '', en: '', sr: '' }, {
        field: 'hint',
        label: 'Hint',
        max: 300,
        required: false,
      }),
      { ru: '', en: '', sr: '' },
    );
    assert.throws(
      () => readTexts({ ru: 'Подсказка', en: '', sr: '' }, {
        field: 'hint',
        label: 'Hint',
        max: 300,
        required: false,
      }),
      (err) => {
        assert.equal(err.field, 'hint.en');
        assert.equal(err.message, 'Hint must be filled in all 3 languages or left empty');
        return true;
      },
    );
  });

  it('rejects a language that is longer than max', () => {
    assert.throws(
      () => readTexts({ ru: 'Я', en: 'Too long', sr: 'Ja' }, {
        field: 'label',
        label: 'Answer label',
        max: 4,
        required: true,
      }),
      (err) => {
        assert.equal(err.field, 'label.en');
        assert.equal(err.message, 'Answer label must be 4 characters or fewer');
        return true;
      },
    );
  });

  it('lists filled texts and missing languages', () => {
    const map = { ru: 'Стол', en: '', sr: 'Sto' };
    assert.deepEqual(allTexts(map), ['Стол', 'Sto']);
    assert.deepEqual(missingLangs(map), ['en']);
  });

  it('in lenient mode requires only Russian and still checks length', () => {
    assert.deepEqual(
      readTexts('Стол', { field: 'name', label: 'Name', max: 120, required: true, lenient: true }),
      { ru: 'Стол', en: '', sr: '' },
    );
    assert.throws(
      () => readTexts({ ru: 'x'.repeat(5), en: '', sr: '' }, {
        field: 'name',
        label: 'Name',
        max: 4,
        required: true,
        lenient: true,
      }),
      (err) => {
        assert.equal(err.field, 'name.ru');
        return true;
      },
    );
  });
});
