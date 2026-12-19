const MODEL_PATTERN = /^[A-Za-z0-9._:/-]{1,100}$/;

export function modelNameError(model) {
  if (typeof model !== 'string' || !MODEL_PATTERN.test(model)) {
    return 'Use 1 to 100 characters: letters, digits, and . _ : / -';
  }
  return '';
}

export function checkResultText(result) {
  if (!result || result.ok !== true) return result?.message || '';
  return `Connected · ${result.ms} ms · ${result.message}`;
}

function blank(value) {
  return typeof value === 'string' && value.trim() === '';
}

function unit(value) {
  if (blank(value)) return Number.NaN;
  return typeof value === 'number' ? value : Number(value);
}

export function thresholdFieldErrors({ highConfidence, mediumConfidence, waitSeconds }) {
  const errors = {};
  const high = unit(highConfidence);
  const medium = unit(mediumConfidence);
  const wait = blank(waitSeconds) ? Number.NaN : (typeof waitSeconds === 'number' ? waitSeconds : Number(waitSeconds));
  if (!Number.isFinite(high) || high < 0 || high > 1) {
    errors.highConfidence = 'High confidence must be a number from 0 to 1';
  }
  if (!Number.isFinite(medium) || medium < 0 || medium > 1) {
    errors.mediumConfidence = 'Medium confidence must be a number from 0 to 1';
  } else if (Number.isFinite(high) && medium >= high) {
    errors.mediumConfidence = 'Medium must be lower than high';
  }
  if (!Number.isInteger(wait) || wait < 1 || wait > 30) {
    errors.waitSeconds = 'Wait must be a whole number from 1 to 30';
  }
  return errors;
}

export function optionLines(text) {
  return String(text ?? '').split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
}

export function phraseError(phrase) {
  if (typeof phrase !== 'string' || phrase.trim().length < 1 || phrase.trim().length > 300) {
    return 'Phrase must be 1 to 300 characters';
  }
  return '';
}

export function optionsError(text) {
  const lines = optionLines(text);
  if (lines.length > 10 || lines.some((line) => line.length > 80)) {
    return 'Enter up to 10 options of 1 to 80 characters';
  }
  return '';
}

const OUTCOME_LABELS = {
  option: 'Option',
  number: 'Number',
  command: 'Command',
  question: 'Question',
  unclear: 'Not understood',
};

export function outcomeLabel(outcome) {
  return OUTCOME_LABELS[outcome] || OUTCOME_LABELS.unclear;
}

export function confidenceLabel(value) {
  const number = typeof value === 'number' && Number.isFinite(value) ? value : 0;
  return number.toFixed(2);
}

export function tryDetail(result) {
  if (!result || result.ok !== true) return '';
  if (result.outcome === 'option' && result.optionIndex) {
    return `${result.optionIndex}. ${result.optionText ?? ''}`;
  }
  if (result.outcome === 'number' && typeof result.number === 'number') return String(result.number);
  if (result.outcome === 'command' && result.command) {
    return `${result.command.action} ${result.command.object}`;
  }
  return '';
}
