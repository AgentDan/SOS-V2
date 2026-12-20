import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  applyAnswerTranslations,
  applyNameTranslation,
  applyQuestionTranslations,
  answerTranslateItems,
  nameTranslateItems,
  questionTranslateItems,
} from '../model/translate.js';

const card = {
  text: { ru: 'Для кого?', en: '', sr: '' },
  hint: { ru: 'Выберите', en: 'Pick one', sr: '' },
  why: { ru: '', en: '', sr: '' },
  answers: [
    { id: 'a1', label: { ru: 'Я', en: '', sr: '' }, synonyms: { ru: 'себе', en: '', sr: '' } },
    { id: 'a2', label: { ru: 'Мы', en: 'Us', sr: 'Mi' }, synonyms: { ru: '', en: '', sr: '' } },
  ],
};

describe('translate items', () => {
  it('sends only Russian texts whose EN or SR is empty', () => {
    assert.deepEqual(questionTranslateItems(card), [
      { key: 'text', text: 'Для кого?', kind: 'text' },
      { key: 'hint', text: 'Выберите', kind: 'hint' },
    ]);
    assert.deepEqual(answerTranslateItems(card.answers[0]), [
      { key: 'label', text: 'Я', kind: 'label' },
      { key: 'synonyms', text: 'себе', kind: 'synonyms' },
    ]);
    assert.deepEqual(answerTranslateItems(card.answers[1]), []);
    assert.deepEqual(nameTranslateItems({ ru: 'Стол', en: '', sr: '' }), [
      { key: 'name', text: 'Стол', kind: 'name' },
    ]);
    assert.deepEqual(nameTranslateItems({ ru: 'Стол', en: 'Desk', sr: 'Sto' }), []);
  });

  it('fills only empty EN and SR fields', () => {
    const applied = applyQuestionTranslations(card, [
      { key: 'text', en: 'Who is it for?', sr: 'Za koga je?' },
      { key: 'hint', en: 'Choose', sr: 'Izaberite' },
    ]);
    assert.equal(applied.card.text.en, 'Who is it for?');
    assert.equal(applied.card.hint.en, 'Pick one');
    assert.equal(applied.card.hint.sr, 'Izaberite');
    assert.equal(applied.filled, 3);
    const answer = applyAnswerTranslations(card.answers[0], [
      { key: 'label', en: 'Me', sr: 'Ja' },
      { key: 'synonyms', en: 'myself', sr: 'sebe' },
    ]);
    assert.equal(answer.answer.label.en, 'Me');
    assert.equal(answer.answer.synonyms.sr, 'sebe');
    assert.equal(answer.filled, 4);
    const name = applyNameTranslation({ ru: 'Стол', en: 'Desk', sr: '' }, [
      { key: 'name', en: 'Table', sr: 'Sto' },
    ]);
    assert.deepEqual(name.next, { ru: 'Стол', en: 'Desk', sr: 'Sto' });
    assert.equal(name.filled, 1);
  });

  it('leaves the form unchanged when a translation is missing', () => {
    const applied = applyQuestionTranslations(card, []);
    assert.deepEqual(applied.card.text, card.text);
    assert.equal(applied.filled, 0);
    const answer = applyAnswerTranslations(card.answers[0], []);
    assert.deepEqual(answer.answer.label, card.answers[0].label);
    assert.equal(answer.filled, 0);
    const name = applyNameTranslation({ ru: 'Стол', en: '', sr: '' }, []);
    assert.deepEqual(name.next, { ru: 'Стол', en: '', sr: '' });
    assert.equal(name.filled, 0);
  });
});
