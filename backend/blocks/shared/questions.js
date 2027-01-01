export function findQuestion(questions, id) {
  if (!id) return null;
  return questions.find((question) => question.id === id) || null;
}
