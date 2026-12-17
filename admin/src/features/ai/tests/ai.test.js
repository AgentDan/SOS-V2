import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { checkResultText, modelNameError } from '../model/ai.js';

describe('ai model name', () => {
  it('accepts letters, digits, and . _ : / - up to 100 characters', () => {
    assert.equal(modelNameError('pack.v1'), '');
    assert.equal(modelNameError('Org_1:name/part-2'), '');
    assert.equal(modelNameError('a'.repeat(100)), '');
    assert.match(modelNameError(''), /1 to 100/);
    assert.match(modelNameError('bad name'), /1 to 100/);
    assert.match(modelNameError('pack!'), /1 to 100/);
    assert.match(modelNameError('a'.repeat(101)), /1 to 100/);
    assert.match(modelNameError(null), /1 to 100/);
  });
});

describe('ai check result', () => {
  it('shows the connected line on success and only the message on failure', () => {
    assert.equal(
      checkResultText({
        ok: true,
        ms: 42,
        message: 'OpenAI answered and the model was found',
      }),
      'Connected · 42 ms · OpenAI answered and the model was found',
    );
    assert.equal(
      checkResultText({ ok: false, ms: 10, message: 'Could not reach OpenAI' }),
      'Could not reach OpenAI',
    );
    assert.equal(
      checkResultText({ ok: false, ms: 0, message: 'The API key is not set on the server' }),
      'The API key is not set on the server',
    );
  });
});
