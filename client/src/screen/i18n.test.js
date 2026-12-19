import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { dictionary, LANGS } from './i18n.js';

describe('screen i18n', () => {
  it('has the same keys in all three languages and no empty strings', () => {
    const keys = Object.keys(dictionary.en).sort();
    assert.ok(keys.length > 0);
    for (const lang of LANGS) {
      assert.ok(dictionary[lang], `missing dictionary for ${lang}`);
      assert.deepEqual(Object.keys(dictionary[lang]).sort(), keys);
      for (const key of keys) {
        assert.equal(typeof dictionary[lang][key], 'string');
        assert.ok(dictionary[lang][key].length > 0, `${lang}.${key} is empty`);
      }
    }
  });
});
