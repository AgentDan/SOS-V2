import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createPacket } from './packets.js';
import { router } from './orchestrator.js';
import { runTurn } from './run-turn.js';
import { createTrace } from './trace.js';
import { createTurnsStore } from './turns-store.js';

function packet(type) {
  return createPacket({
    type,
    clientId: 'u1',
    turn: 1,
    payload: type === 'text' ? { text: 'hello' } : {},
  });
}

function step(id, extra = {}) {
  return {
    id,
    block: `Block ${id}`,
    file: `backend/pipeline/${id}.js`,
    run: (current) => ({ ...current, seen: [...(current.seen || []), id] }),
    ...extra,
  };
}

describe('pipeline router', () => {
  it('returns the step order for text, answer and open', () => {
    assert.deepEqual(router(packet('text')), ['CL-1', 'AI-1', 'DM-1', 'DM-2', 'SC-1', 'DM-5', 'DM-6']);
    assert.deepEqual(router(packet('answer')), ['CL-1', 'DM-1', 'DM-2', 'SC-1', 'DM-5', 'DM-6']);
    assert.deepEqual(router(packet('open')), ['CL-1', 'SC-1', 'DM-5', 'DM-6']);
  });
});

describe('runTurn', () => {
  it('skips a step when when() returns false and leaves it out of the trace', async () => {
    const trace = createTrace({
      projectId: 'p1',
      userId: 'u1',
      turn: 1,
      lang: 'ru',
      packetType: 'answer',
    });
    const result = await runTurn({
      steps: [
        step('CL-1'),
        step('AI-1', { when: () => false }),
        step('DM-1'),
      ],
      packet: packet('answer'),
      ctx: {},
      trace,
    });
    assert.deepEqual(result.seen, ['CL-1', 'DM-1']);
    assert.deepEqual(trace.toRecord().steps.map((item) => item.id), ['CL-1', 'DM-1']);
  });

  it('records a failed step and rethrows the same error', async () => {
    const trace = createTrace({
      projectId: 'p1',
      userId: 'u1',
      turn: 1,
      lang: 'ru',
      packetType: 'text',
    });
    const boom = new Error('step failed');
    await assert.rejects(
      () => runTurn({
        steps: [
          step('CL-1'),
          {
            id: 'AI-1',
            block: 'AI layer 1 (code)',
            file: 'backend/blocks/ai-1-dictionary/index.js',
            run() {
              throw boom;
            },
          },
        ],
        packet: packet('text'),
        ctx: {},
        trace,
      }),
      (err) => err === boom,
    );
    const record = trace.toRecord();
    assert.equal(record.failed, true);
    assert.equal(record.steps[1].id, 'AI-1');
    assert.equal(record.steps[1].error, 'step failed');
  });
});

describe('trace limits', () => {
  it('cuts long strings, large fields, and secret keys', () => {
    const trace = createTrace({
      projectId: 'p1',
      userId: 'u1',
      turn: 1,
      lang: 'en',
      packetType: 'text',
    });
    const long = 'x'.repeat(501);
    const huge = { blob: 'y'.repeat(8001) };
    trace.addStep({
      id: 'CL-1',
      block: 'Entry',
      file: 'backend/blocks/cl-1-entry/index.js',
      ms: 1,
      input: {
        text: long,
        password: 'secret-value',
        nested: { Token: 'abc', apiKey: 'k', authorization: 'Bearer z' },
      },
      output: huge,
    });
    const recorded = trace.toRecord().steps[0];
    assert.equal(recorded.input.text, `${'x'.repeat(500)}…`);
    assert.equal(recorded.input.password, '[hidden]');
    assert.equal(recorded.input.nested.Token, '[hidden]');
    assert.equal(recorded.input.nested.apiKey, '[hidden]');
    assert.equal(recorded.input.nested.authorization, '[hidden]');
    assert.equal(recorded.output._cut, true);
    assert.equal(typeof recorded.output.preview, 'string');
    assert.equal(recorded.output.preview.length, 500);
  });

  it('keeps at most 40 steps in one turn', () => {
    const trace = createTrace({
      projectId: 'p1',
      userId: 'u1',
      turn: 1,
      lang: 'ru',
      packetType: 'open',
    });
    for (let index = 0; index < 45; index += 1) {
      trace.addStep({
        id: String(index + 1),
        block: 'Entry',
        file: 'backend/blocks/cl-1-entry/index.js',
        ms: 1,
        input: { index },
        output: { index },
      });
    }
    assert.equal(trace.toRecord().steps.length, 40);
  });
});

function mongoError(code, message) {
  const err = new Error(message);
  err.code = code;
  return err;
}

function createFakeCollection({ dropIndexError } = {}) {
  const createdIndexes = [];
  const droppedIndexes = [];
  const docs = [];
  return {
    createdIndexes,
    droppedIndexes,
    docs,
    async createIndex(spec, options) {
      createdIndexes.push({ spec, options });
      return 'ok';
    },
    async dropIndex(name) {
      droppedIndexes.push(name);
      if (dropIndexError) throw dropIndexError;
      return { ok: 1 };
    },
    async insertOne(doc) {
      docs.push(doc);
      return { insertedId: doc.id };
    },
  };
}

function sampleTurn() {
  return {
    projectId: 'p1',
    userId: 'u1',
    turn: 1,
    lang: 'ru',
    packetType: 'open',
    at: '2026-12-20T10:00:00.000Z',
    ms: 12,
    failed: false,
    steps: [{ id: 'CL-1', block: 'Entry', file: 'backend/blocks/cl-1-entry/index.js', ms: 1, input: {}, output: {} }],
  };
}

describe('createTurnsStore', () => {
  it('does not create a TTL index, drops expireAt_1, ignores missing index or collection, and does not swallow other drop errors', async () => {
    const collection = createFakeCollection();
    const store = createTurnsStore(collection);
    const saved = await store.add(sampleTurn());
    assert.equal(collection.createdIndexes.some((item) => item.spec?.expireAt === 1 || item.options?.expireAfterSeconds === 0), false);
    assert.deepEqual(collection.droppedIndexes, ['expireAt_1']);
    assert.equal(Object.hasOwn(collection.docs[0], 'expireAt'), false);
    assert.equal(Object.hasOwn(saved, 'expireAt'), false);

    for (const code of [26, 27]) {
      const missing = createFakeCollection({ dropIndexError: mongoError(code, 'missing') });
      const missingStore = createTurnsStore(missing);
      const stored = await missingStore.add(sampleTurn());
      assert.equal(typeof stored.id, 'string');
      assert.equal(missing.docs.length, 1);
    }

    const failing = createFakeCollection({ dropIndexError: mongoError(13, 'unauthorized') });
    const failingStore = createTurnsStore(failing);
    await assert.rejects(() => failingStore.add(sampleTurn()), (err) => err.code === 13);
    assert.equal(failing.docs.length, 0);
  });
});
