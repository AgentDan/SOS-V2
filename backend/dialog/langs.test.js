import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { asLangMap, pickLang, readLang, trimLangMap } from './langs.js';

describe('dialog langs', () => {
  it('treats a plain string as Russian', () => {
    assert.deepEqual(asLangMap('Who is it for?'), {
      ru: 'Who is it for?',
      en: '',
      sr: '',
    });
  });

  it('keeps a language map and fills missing keys', () => {
    assert.deepEqual(asLangMap({ en: 'Hello', ru: 'Привет' }), {
      ru: 'Привет',
      en: 'Hello',
      sr: '',
    });
  });

  it('picks the requested language and falls back to Russian', () => {
    const map = { ru: 'Стол', en: 'Table', sr: '' };
    assert.equal(pickLang(map, 'ru'), 'Стол');
    assert.equal(pickLang(map, 'sr'), 'Стол');
    assert.equal(pickLang('Same', 'sr'), 'Same');
  });

  it('reads only en, sr and ru', () => {
    assert.equal(readLang('SR'), 'sr');
    assert.equal(readLang('de'), 'ru');
    assert.equal(readLang(''), 'ru');
  });

  it('trims every language', () => {
    assert.deepEqual(trimLangMap({ en: '  Hi  ', sr: ' Zdravo ', ru: '' }), {
      ru: '',
      en: 'Hi',
      sr: 'Zdravo',
    });
  });
});
