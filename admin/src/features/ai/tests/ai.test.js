import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  checkResultText,
  confidenceLabel,
  modelNameError,
  optionsError,
  outcomeLabel,
  phraseError,
  thresholdFieldErrors,
  tryDetail,
} from '../model/ai.js';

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

describe('ai thresholds and wait', () => {
  it('accepts the working defaults and rejects a pair or a wait outside 1 to 30', () => {
    assert.deepEqual(thresholdFieldErrors({ highConfidence: '0.8', mediumConfidence: '0.5', waitSeconds: '5' }), {});
    assert.equal(thresholdFieldErrors({ highConfidence: '0.5', mediumConfidence: '0.5', waitSeconds: '5' }).mediumConfidence, 'Medium must be lower than high');
    assert.equal(thresholdFieldErrors({ highConfidence: '0.8', mediumConfidence: '1.2', waitSeconds: '5' }).mediumConfidence, 'Medium confidence must be a number from 0 to 1');
    assert.match(thresholdFieldErrors({ highConfidence: '0.8', mediumConfidence: '0.5', waitSeconds: '0' }).waitSeconds, /1 to 30/);
    assert.match(thresholdFieldErrors({ highConfidence: '0.8', mediumConfidence: '0.5', waitSeconds: '31' }).waitSeconds, /1 to 30/);
    assert.match(thresholdFieldErrors({ highConfidence: '0.8', mediumConfidence: '0.5', waitSeconds: '1.5' }).waitSeconds, /1 to 30/);
  });
});

describe('ai try result text', () => {
  it('labels each outcome, formats confidence, and shows the chosen option, number, or command', () => {
    assert.equal(outcomeLabel('option'), 'Option');
    assert.equal(outcomeLabel('number'), 'Number');
    assert.equal(outcomeLabel('command'), 'Command');
    assert.equal(outcomeLabel('question'), 'Question');
    assert.equal(outcomeLabel('unclear'), 'Not understood');
    assert.equal(confidenceLabel(0.8), '0.80');
    assert.equal(confidenceLabel(1), '1.00');
    assert.equal(tryDetail({ ok: true, outcome: 'option', optionIndex: 3, optionText: '3 monitors' }), '3. 3 monitors');
    assert.equal(tryDetail({ ok: true, outcome: 'number', number: 3 }), '3');
    assert.equal(tryDetail({ ok: true, outcome: 'command', command: { action: 'add', object: 'lamp' } }), 'add lamp');
    assert.equal(tryDetail({ ok: true, outcome: 'unclear' }), '');
    assert.equal(phraseError('  '), 'Phrase must be 1 to 300 characters');
    assert.equal(phraseError('three screens'), '');
    assert.equal(optionsError('1 monitor\n\n2 monitors'), '');
    assert.match(optionsError(Array.from({ length: 11 }, () => 'desk').join('\n')), /10 options/);
  });
});
