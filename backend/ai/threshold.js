const OUTCOMES = ['option', 'number', 'command', 'question', 'unclear'];
const COMMANDS = ['add', 'delete', 'change', 'move'];

const UNCLEAR = {
  outcome: 'unclear',
  optionIndex: null,
  number: null,
  commandAction: null,
  commandObject: null,
  confidence: 0,
};

function unclear() {
  return { ...UNCLEAR };
}

export function validateReply(reply, optionCount) {
  if (!reply || typeof reply !== 'object') return unclear();
  if (!OUTCOMES.includes(reply.outcome)) return unclear();

  const confidence = reply.confidence;
  if (typeof confidence !== 'number' || !Number.isFinite(confidence) || confidence < 0 || confidence > 1) {
    return unclear();
  }

  if (reply.outcome === 'question' || reply.outcome === 'unclear') {
    return { ...unclear(), outcome: reply.outcome, confidence };
  }

  if (reply.outcome === 'option') {
    const count = Number.isInteger(optionCount) && optionCount > 0 ? optionCount : 0;
    if (!Number.isInteger(reply.optionIndex) || reply.optionIndex < 1 || reply.optionIndex > count) {
      return unclear();
    }
    return { ...unclear(), outcome: 'option', optionIndex: reply.optionIndex, confidence };
  }

  if (reply.outcome === 'number') {
    if (typeof reply.number !== 'number' || !Number.isFinite(reply.number)) return unclear();
    return { ...unclear(), outcome: 'number', number: reply.number, confidence };
  }

  const object = typeof reply.commandObject === 'string' ? reply.commandObject.trim() : '';
  if (!COMMANDS.includes(reply.commandAction) || object.length < 1 || object.length > 60) return unclear();
  return {
    ...unclear(),
    outcome: 'command',
    commandAction: reply.commandAction,
    commandObject: object,
    confidence,
  };
}

export function decide(reply, { high, medium }) {
  if (!reply || reply.outcome === 'unclear') return 'buttons';
  const confidence = typeof reply.confidence === 'number' ? reply.confidence : 0;
  if (confidence >= high) return 'accept';
  if (confidence >= medium) return 'confirm';
  return 'buttons';
}
