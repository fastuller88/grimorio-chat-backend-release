const assert = require('node:assert/strict');
const { test } = require('node:test');
const {
  OpenAIResponseStreamAdapter,
} = require('../../artifacts/definition-contract/modules/inference/infrastructure/openai-response-stream.adapter.js');
const {
  SelectableLanguageModelAdapter,
} = require('../../artifacts/definition-contract/modules/inference/infrastructure/selectable-language-model.adapter.js');
const {
  LanguageModelError,
  LanguageModelSelectionError,
} = require('../../artifacts/definition-contract/definition-contract/language-model-transport.js');
const {
  resolveDefinition,
} = require('../../artifacts/definition-contract/definition-contract/resolve-definition.js');
const {
  demoDefinition,
} = require('../../artifacts/definition-contract/demo-definition/demo-definition.js');
async function collect(stream) {
  const values = [];
  for await (const event of stream) values.push(event);
  return values;
}
async function* events(items) {
  yield* items;
}
const input = () => ({ signal: new AbortController().signal, request: { text: 'synthetic' } });
const complete = {
  type: 'response.completed',
  response: {
    model: 'synthetic-model',
    usage: { input_tokens: 2, output_tokens: 3, total_tokens: 5 },
  },
};

test('neutral demo flows through actual router and transport without a private definition', async () => {
  const definition = resolveDefinition(
    demoDefinition,
    { packageId: 'neutral-chat-demo', packageVersion: '1.0.0', allowDemo: true },
    { profileId: 'neutral-demo', options: { model: 'synthetic-model' } },
  );
  let prepared, options;
  const signal = new AbortController().signal;
  const transport = new OpenAIResponseStreamAdapter(
    {
      async create(body, settings) {
        assert.strictEqual(body, prepared);
        assert.strictEqual(settings, options);
        return events([
          { type: 'response.output_text.delta', delta: '' },
          { type: 'response.output_text.delta', delta: 'Hello' },
          complete,
        ]);
      },
    },
    {
      prepare(value) {
        prepared = { ...definition.bindings.generation.prepare(value).request, stream: true };
        options = { signal: value.signal };
        return { request: prepared, options };
      },
    },
  );
  const never = {
    streamResponse() {
      throw new Error('unexpected fallback');
    },
  };
  const router = new SelectableLanguageModelAdapter(
    { mode: 'openai', model: 'synthetic-model' },
    ['synthetic-model'],
    never,
    transport,
  );
  const result = await collect(
    router.streamResponse({ messages: [{ role: 'user', text: '  hello\r\n' }], signal }),
  );
  assert.equal(prepared.input[0].content, '  hello\r\n');
  assert.equal(prepared.instructions, 'You are a neutral demonstration assistant.');
  assert.strictEqual(options.signal, signal);
  assert.deepEqual(result, [
    { type: 'text_delta', delta: 'Hello' },
    {
      type: 'completed',
      metadata: {
        model: 'synthetic-model',
        inputTokenCount: 2,
        outputTokenCount: 3,
        totalTokenCount: 5,
      },
    },
  ]);
});

for (const [event, code] of [
  [
    { type: 'response.failed', response: { error: { code: 'insufficient_quota' } } },
    'quota_exhausted',
  ],
  [
    {
      type: 'response.incomplete',
      response: { incomplete_details: { reason: 'max_output_tokens' } },
    },
    'output_limit_reached',
  ],
  [
    { type: 'response.incomplete', response: { incomplete_details: { reason: 'content_filter' } } },
    'content_filtered',
  ],
  [{ type: 'error', code: 'rate_limit_exceeded' }, 'rate_limited'],
  [{ type: 'response.refusal.done' }, 'request_rejected'],
]) {
  test(`normalizes ${event.type} to ${code}`, async () => {
    const adapter = new OpenAIResponseStreamAdapter(
      {
        async create() {
          return events([event]);
        },
      },
      { prepare: (value) => ({ request: {}, options: { signal: value.signal } }) },
    );
    await assert.rejects(
      collect(adapter.streamResponse(input())),
      (error) => error instanceof LanguageModelError && error.code === code,
    );
  });
}

test('rejects a stream without a completion event', async () => {
  const adapter = new OpenAIResponseStreamAdapter(
    {
      async create() {
        return events([]);
      },
    },
    { prepare: (value) => ({ request: {}, options: { signal: value.signal } }) },
  );
  await assert.rejects(collect(adapter.streamResponse(input())), { code: 'provider_stream_ended' });
});

test('preserves cancellation failure and does not retry', async () => {
  const controller = new AbortController();
  controller.abort();
  const failure = new Error('synthetic cancellation');
  let calls = 0;
  const adapter = new OpenAIResponseStreamAdapter(
    {
      async create() {
        calls++;
        throw failure;
      },
    },
    { prepare: (value) => ({ request: {}, options: { signal: value.signal } }) },
  );
  await assert.rejects(
    collect(adapter.streamResponse({ signal: controller.signal })),
    (error) => error === failure,
  );
  assert.equal(calls, 1);
});

test('keeps unknown provider error contents out of the public error', async () => {
  const adapter = new OpenAIResponseStreamAdapter(
    {
      async create() {
        throw new Error('SYNTHETIC_PRIVATE_PAYLOAD');
      },
    },
    { prepare: (value) => ({ request: {}, options: { signal: value.signal } }) },
  );
  await assert.rejects(collect(adapter.streamResponse(input())), (error) => {
    assert.equal(error.code, 'provider_sdk_error');
    assert.ok(!error.message.includes('SYNTHETIC_PRIVATE_PAYLOAD'));
    return true;
  });
});

test('router preserves concrete request, signal and extra fields', async () => {
  const source = {
    ...input(),
    sourceMessageId: 'synthetic-id',
    definitionState: { count: 1 },
    selection: { mode: 'openai', model: 'chosen', extension: 'synthetic-policy' },
  };
  let received;
  const adapter = {
    async *streamResponse(value) {
      received = value;
      yield { type: 'completed', metadata: { model: value.model } };
    },
  };
  const router = new SelectableLanguageModelAdapter(
    { mode: 'deterministic', model: 'chosen' },
    ['chosen'],
    adapter,
    adapter,
  );
  await collect(router.streamResponse(source));
  assert.strictEqual(received.request, source.request);
  assert.strictEqual(received.signal, source.signal);
  assert.strictEqual(received.definitionState, source.definitionState);
  assert.strictEqual(received.selection, source.selection);
  assert.equal(source.model, undefined);
  assert.equal(received.model, 'chosen');
  assert.deepEqual(router.validateSelection(source.selection), source.selection);
});

for (const [selection, client, reason] of [
  [{ mode: 'openai', model: 'not-allowed' }, null, 'model_not_allowed'],
  [{ mode: 'openai', model: 'allowed' }, null, 'openai_unavailable'],
]) {
  test(`router fails closed for ${reason}`, async () => {
    const never = {
      streamResponse() {
        throw new Error('unexpected fallback');
      },
    };
    const router = new SelectableLanguageModelAdapter(
      { mode: 'deterministic', model: 'allowed' },
      ['allowed'],
      never,
      client,
    );
    await assert.rejects(
      collect(router.streamResponse({ ...input(), selection })),
      (error) => error instanceof LanguageModelSelectionError && error.reason === reason,
    );
  });
}
