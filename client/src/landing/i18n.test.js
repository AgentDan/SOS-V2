import { afterEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { dictionary, getInitialLang, LANGS, STORAGE_KEY } from './i18n.js';

const originalStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');

function memoryStorage(initial = {}) {
  const data = { ...initial };
  return {
    getItem(key) {
      return Object.prototype.hasOwnProperty.call(data, key) ? data[key] : null;
    },
    setItem(key, value) {
      data[key] = String(value);
    },
    removeItem(key) {
      delete data[key];
    },
  };
}

function setStorage(store) {
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    writable: true,
    value: store,
  });
}

afterEach(() => {
  if (originalStorage) Object.defineProperty(globalThis, 'localStorage', originalStorage);
  else delete globalThis.localStorage;
});

describe('landing i18n', () => {
  it('has every key in all three languages', () => {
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

  it('returns en when nothing is stored', () => {
    setStorage(memoryStorage());
    assert.equal(getInitialLang(), 'en');
  });

  it('returns en when the stored value is wrong', () => {
    setStorage(memoryStorage({ [STORAGE_KEY]: 'de' }));
    assert.equal(getInitialLang(), 'en');
  });
});
