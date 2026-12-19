export function toggleChip(selected, id) {
  const list = Array.isArray(selected) ? selected : [];
  return list.includes(id) ? list.filter((item) => item !== id) : [...list, id];
}

export function moveUp(order, id) {
  const list = Array.isArray(order) ? [...order] : [];
  const index = list.indexOf(id);
  if (index <= 0) return list;
  const previous = list[index - 1];
  list[index - 1] = list[index];
  list[index] = previous;
  return list;
}

export function buildAnswer(question, value) {
  return {
    type: 'form',
    questionId: question.id,
    form: question.form,
    value,
  };
}
