export function choiceClass({ selected = false, card = false } = {}) {
  return `ui-choice${card ? ' ui-choice-card' : ''}${selected ? ' is-on' : ''}`;
}
