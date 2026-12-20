import { useState } from 'react';
import { translateTexts } from '../api/translate.api.js';

export function useTranslate() {
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');

  async function run(items, apply) {
    setError('');
    setStatus('');
    if (!items.length) {
      setStatus('Nothing to translate');
      return null;
    }
    setBusy(true);
    try {
      const data = await translateTexts(items);
      const result = apply(data?.items || []);
      setStatus(`Done: ${result.filled} fields filled`);
      return result;
    } catch (err) {
      setError(err.message || 'Could not translate');
      return null;
    } finally {
      setBusy(false);
    }
  }

  return { busy, status, error, run };
}
