import questions from './stub-script.js';

const CLOSING_REPLY = 'Спасибо, на этом всё.';

let index = 0;

function turnAt(nextIndex) {
  if (nextIndex >= questions.length) {
    return { reply: CLOSING_REPLY, question: null };
  }
  const question = questions[nextIndex];
  return { reply: question.text, question };
}

export function startDialog() {
  index = 0;
  return turnAt(0);
}

export function sendAnswer(_answer) {
  index += 1;
  return turnAt(index);
}
