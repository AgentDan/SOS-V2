import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createOpenAiClient } from './openai.js';

const FIXTURE_KEY = 'fixture-key-for-openai-client-test';
const BODY_MARKER = 'openai-body-marker-do-not-leak';

function listen(server) {
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve(server.address().port));
  });
}

function closeServer(server) {
  if (typeof server.closeAllConnections === 'function') server.closeAllConnections();
  return new Promise((resolve, reject) => {
    server.close((err) => (err ? reject(err) : resolve()));
  });
}

function startProbe() {
  const seen = { hits: 0, bearer: false, path: '' };
  let status = 200;
  let delayMs = 0;
  const server = http.createServer((req, res) => {
    seen.hits += 1;
    seen.path = req.url || '';
    const header = req.headers.authorization || '';
    seen.bearer = header === `Bearer ${FIXTURE_KEY}`;
    const send = () => {
      if (res.writableEnded) return;
      res.writeHead(status, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: { message: BODY_MARKER } }));
    };
    if (delayMs > 0) setTimeout(send, delayMs);
    else send();
  });

  return listen(server).then((port) => ({
    baseUrl: `http://127.0.0.1:${port}`,
    seen,
    setStatus(next) {
      status = next;
      delayMs = 0;
    },
    setDelay(next) {
      delayMs = next;
      status = 200;
    },
    close: () => closeServer(server),
  }));
}

function assertNoMarker(result) {
  const text = JSON.stringify(result);
  assert.equal(text.includes(BODY_MARKER), false);
  assert.equal(text.includes(FIXTURE_KEY), false);
  assert.equal(text.includes('Bearer'), false);
  assert.equal(text.includes('Authorization'), false);
}

describe('openai client', () => {
  it('reports ok, unauthorized, not found, rate limit, and a provider error without the response body', async () => {
    const probe = await startProbe();
    try {
      const client = createOpenAiClient({
        getKey: () => FIXTURE_KEY,
        baseUrl: probe.baseUrl,
        timeoutMs: 1000,
      });

      probe.setStatus(200);
      const ok = await client.checkModel('pack.v1');
      assert.equal(ok.ok, true);
      assert.equal(typeof ok.ms, 'number');
      assert.equal(Object.hasOwn(ok, 'reason'), false);
      assert.equal(probe.seen.path, '/models/pack.v1');
      assert.equal(probe.seen.bearer, true);
      assertNoMarker(ok);

      const slash = await client.checkModel('a/b');
      assert.equal(slash.ok, true);
      assert.equal(probe.seen.path, '/models/a%2Fb');

      const cases = [
        [401, 'unauthorized'],
        [403, 'unauthorized'],
        [404, 'model_not_found'],
        [429, 'rate_limited'],
        [500, 'provider_error'],
      ];
      for (const [status, reason] of cases) {
        probe.setStatus(status);
        const result = await client.checkModel('pack.v1');
        assert.equal(result.ok, false);
        assert.equal(result.reason, reason);
        assert.equal(typeof result.ms, 'number');
        assertNoMarker(result);
      }
    } finally {
      await probe.close();
    }
  });

  it('returns timeout when the server is slower than timeoutMs', async () => {
    const probe = await startProbe();
    try {
      probe.setDelay(1000);
      const client = createOpenAiClient({
        getKey: () => FIXTURE_KEY,
        baseUrl: probe.baseUrl,
        timeoutMs: 40,
      });
      const result = await client.checkModel('pack.v1');
      assert.equal(result.ok, false);
      assert.equal(result.reason, 'timeout');
      assert.ok(result.ms < 700);
      assertNoMarker(result);
    } finally {
      await probe.close();
    }
  });

  it('returns unreachable for a closed port and drops fetch errors that mention headers', async () => {
    const server = http.createServer();
    const port = await listen(server);
    await closeServer(server);

    const client = createOpenAiClient({
      getKey: () => FIXTURE_KEY,
      baseUrl: `http://127.0.0.1:${port}`,
      timeoutMs: 1000,
    });
    const closed = await client.checkModel('pack.v1');
    assert.equal(closed.ok, false);
    assert.equal(closed.reason, 'unreachable');
    assertNoMarker(closed);

    const leaking = createOpenAiClient({
      getKey: () => FIXTURE_KEY,
      baseUrl: 'http://127.0.0.1',
      fetchImpl: async () => {
        throw new Error(`Authorization: Bearer ${FIXTURE_KEY}`);
      },
    });
    const thrown = await leaking.checkModel('pack.v1');
    assert.equal(thrown.ok, false);
    assert.equal(thrown.reason, 'unreachable');
    assertNoMarker(thrown);
  });

  it('returns no_key and does not call the server when the key is empty', async () => {
    const probe = await startProbe();
    try {
      for (const getKey of [() => '', () => '   ', () => undefined]) {
        const client = createOpenAiClient({
          getKey,
          baseUrl: probe.baseUrl,
        });
        assert.equal(client.keyConfigured(), false);
        const result = await client.checkModel('pack.v1');
        assert.deepEqual(
          { ok: result.ok, reason: result.reason },
          { ok: false, reason: 'no_key' },
        );
        assertNoMarker(result);
      }
      assert.equal(probe.seen.hits, 0);

      const previous = process.env.OPENAI_API_KEY;
      try {
        delete process.env.OPENAI_API_KEY;
        const fromEnv = createOpenAiClient({ baseUrl: probe.baseUrl });
        assert.equal(fromEnv.keyConfigured(), false);
        const result = await fromEnv.checkModel('pack.v1');
        assert.equal(result.reason, 'no_key');
        assert.equal(probe.seen.hits, 0);
      } finally {
        if (previous === undefined) delete process.env.OPENAI_API_KEY;
        else process.env.OPENAI_API_KEY = previous;
      }
    } finally {
      await probe.close();
    }
  });
});
