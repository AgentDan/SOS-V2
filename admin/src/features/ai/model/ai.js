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
