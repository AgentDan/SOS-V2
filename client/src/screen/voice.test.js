import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { isVoiceSupported, mergeTranscript, recognitionLang } from './voice.js';

describe('voice helpers', () => {
  it('maps UI language to a speech recognition language', () => {
    assert.equal(recognitionLang('ru'), 'ru-RU');
    assert.equal(recognitionLang('en'), 'en-US');
    assert.equal(recognitionLang('sr'), 'sr-RS');
  });

  it('detects speech recognition on a fake window', () => {
    assert.equal(isVoiceSupported({}), false);
    assert.equal(isVoiceSupported({ SpeechRecognition: function SpeechRecognition() {} }), true);
    assert.equal(isVoiceSupported({ webkitSpeechRecognition: function webkitSpeechRecognition() {} }), true);
    assert.equal(isVoiceSupported(null), false);
  });

  it('merges final and interim transcript text', () => {
    assert.equal(mergeTranscript('', ''), '');
    assert.equal(mergeTranscript('привет', ''), 'привет');
    assert.equal(mergeTranscript('', 'как'), 'как');
    assert.equal(mergeTranscript('привет', 'как дела'), 'привет как дела');
    assert.equal(mergeTranscript('  стол  ', '  белый '), 'стол белый');
  });
});
