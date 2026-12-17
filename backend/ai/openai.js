function readKey(getKey) {
  const value = getKey();
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  return trimmed ? trimmed : '';
}

function resolveBaseUrl(baseUrl) {
  const raw = baseUrl !== undefined && baseUrl !== null && baseUrl !== ''
    ? baseUrl
    : (process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1');
  return String(raw).replace(/\/+$/, '');
}

function isTimeout(err) {
  const name = err?.name;
  const cause = err?.cause?.name;
  return name === 'AbortError' || name === 'TimeoutError' || cause === 'AbortError' || cause === 'TimeoutError';
}

async function discard(response) {
  try {
    if (response?.body?.cancel) await response.body.cancel();
  } catch {
    // The body is never read, logged, or returned.
  }
}

function failed(started, reason) {
  return { ok: false, ms: Date.now() - started, reason };
}

export function createOpenAiClient({
  getKey = () => process.env.OPENAI_API_KEY,
  baseUrl,
  timeoutMs = 10000,
  fetchImpl = globalThis.fetch,
} = {}) {
  function keyConfigured() {
    return readKey(getKey) !== '';
  }

  async function checkModel(model) {
    const started = Date.now();
    const key = readKey(getKey);
    if (!key) return failed(started, 'no_key');

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    if (typeof timer.unref === 'function') timer.unref();

    try {
      const url = `${resolveBaseUrl(baseUrl)}/models/${encodeURIComponent(model)}`;
      const response = await fetchImpl(url, {
        method: 'GET',
        headers: { Authorization: `Bearer ${key}` },
        signal: controller.signal,
      });
      await discard(response);
      const ms = Date.now() - started;
      if (response.ok) return { ok: true, ms };
      if (response.status === 401 || response.status === 403) return { ok: false, ms, reason: 'unauthorized' };
      if (response.status === 404) return { ok: false, ms, reason: 'model_not_found' };
      if (response.status === 429) return { ok: false, ms, reason: 'rate_limited' };
      return { ok: false, ms, reason: 'provider_error' };
    } catch (err) {
      return failed(started, isTimeout(err) ? 'timeout' : 'unreachable');
    } finally {
      clearTimeout(timer);
    }
  }

  return { keyConfigured, checkModel };
}
