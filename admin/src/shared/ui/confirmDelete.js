export function deleteConfirmEnabled(typed, expected) {
  const want = String(expected ?? '');
  return want !== '' && String(typed ?? '') === want;
}
