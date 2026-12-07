const assert = require('node:assert/strict');
const { test } = require('node:test');
const {
  resolveDefinition,
} = require('../../artifacts/definition-contract/definition-contract/resolve-definition.js');
const {
  executeDefinitionRequest,
} = require('../../artifacts/definition-contract/definition-contract/request-boundary.js');
const {
  demoDefinition,
} = require('../../artifacts/definition-contract/demo-definition/demo-definition.js');

const expected = {
  packageId: 'neutral-chat-demo',
  packageVersion: '1.0.0',
  allowDemo: true,
};
const selection = { profileId: 'neutral-demo', options: { model: 'synthetic-model' } };

for (const [name, definition, requirements, request, code] of [
  ['missing package', undefined, expected, selection, 'definition_required'],
  [
    'incompatible contract',
    { ...demoDefinition, manifest: { ...demoDefinition.manifest, contractVersion: 2 } },
    expected,
    selection,
    'definition_contract_incompatible',
  ],
  [
    'wrong package',
    demoDefinition,
    { ...expected, packageId: 'different' },
    selection,
    'definition_package_mismatch',
  ],
  [
    'wrong version',
    demoDefinition,
    { ...expected, packageVersion: '2.0.0' },
    selection,
    'definition_package_mismatch',
  ],
  [
    'demo not authorized',
    demoDefinition,
    { ...expected, allowDemo: false },
    selection,
    'definition_demo_forbidden',
  ],
  [
    'unknown profile',
    demoDefinition,
    expected,
    { ...selection, profileId: 'missing' },
    'definition_profile_unknown',
  ],
]) {
  test(`rejects ${name} without a fallback`, () => {
    assert.throws(
      () => resolveDefinition(definition, requirements, request),
      (error) => {
        assert.equal(error.code, code);
        assert.equal(error.message, code);
        return true;
      },
    );
  });
}

test('passes the exact selection and returns the original resolved object', () => {
  const result = { profile: { id: 'synthetic' }, bindings: {} };
  const definition = {
    manifest: { ...demoDefinition.manifest, kind: 'application' },
    resolve(input) {
      assert.strictEqual(input, selection);
      return result;
    },
  };
  assert.strictEqual(resolveDefinition(definition, expected, selection), result);
});

test('does not invoke private bindings after a compatibility failure', () => {
  let calls = 0;
  const definition = {
    ...demoDefinition,
    resolve() {
      calls++;
      throw new Error('must not run');
    },
  };
  assert.throws(() =>
    resolveDefinition(definition, { ...expected, packageVersion: 'wrong' }, selection),
  );
  assert.equal(calls, 0);
});

test('forwards full request, options, input and result without cloning or normalization', async () => {
  const input = Object.freeze({ text: '  á\r\n\n', state: Object.freeze({ optional: undefined }) });
  const request = Object.freeze({
    model: 'synthetic-model',
    instructions: '  preserve\r\n雪  ',
    input: Object.freeze([{ role: 'user', content: '\nhello\n' }]),
    store: false,
    optional: undefined,
    max_output_tokens: 0,
  });
  const options = Object.freeze({ timeout: 1500, signal: new AbortController().signal });
  const originalBytes = JSON.stringify(request);
  const result = Object.freeze({ value: 'synthetic-result' });
  const events = [];
  const completion = executeDefinitionRequest(
    {
      prepare(received) {
        events.push('prepare');
        assert.strictEqual(received, input);
        return { request, options };
      },
    },
    input,
    {
      async execute(body, transportOptions) {
        events.push('execute');
        assert.strictEqual(body, request);
        assert.strictEqual(transportOptions, options);
        assert.equal(JSON.stringify(body), originalBytes);
        assert.ok(Object.hasOwn(body, 'optional'));
        return result;
      },
    },
  );
  assert.strictEqual(await completion, result);
  assert.deepEqual(events, ['prepare', 'execute']);
});

test('does not execute the provider when preparation rejects', () => {
  const failure = new Error('synthetic-preparation-failure');
  let executed = false;
  assert.throws(
    () =>
      executeDefinitionRequest(
        {
          prepare() {
            throw failure;
          },
        },
        {},
        {
          async execute() {
            executed = true;
          },
        },
      ),
    (error) => error === failure,
  );
  assert.equal(executed, false);
});

test('propagates provider rejection without retries or replacement results', async () => {
  const failure = new Error('synthetic-provider-failure');
  let calls = 0;
  await assert.rejects(
    executeDefinitionRequest(
      { prepare: () => ({ request: {}, options: undefined }) },
      {},
      {
        async execute() {
          calls++;
          throw failure;
        },
      },
    ),
    (error) => error === failure,
  );
  assert.equal(calls, 1);
});

test('explicit demo prepares an isolated neutral request', async () => {
  const resolved = resolveDefinition(demoDefinition, expected, selection);
  const other = resolveDefinition(demoDefinition, expected, {
    ...selection,
    options: { model: 'other-synthetic-model' },
  });
  const input = Object.freeze({
    messages: Object.freeze([
      Object.freeze({ role: 'user', text: '  Hello\r\n' }),
      Object.freeze({ role: 'assistant', text: 'Previous reply' }),
    ]),
  });
  let calls = 0;
  await executeDefinitionRequest(resolved.bindings.generation, input, {
    async execute(body, options) {
      calls++;
      assert.deepEqual(body, {
        model: 'synthetic-model',
        instructions: 'You are a neutral demonstration assistant.',
        input: [
          { role: 'user', content: '  Hello\r\n' },
          { role: 'assistant', content: 'Previous reply' },
        ],
        store: false,
      });
      assert.equal(options, undefined);
    },
  });
  assert.equal(calls, 1);
  assert.equal(other.bindings.generation.prepare(input).request.model, 'other-synthetic-model');
  assert.equal(resolved.profile.model, 'synthetic-model');
});

test('demo requires an explicitly supplied model', () => {
  assert.throws(
    () => resolveDefinition(demoDefinition, expected, { ...selection, options: { model: ' ' } }),
    /demo_model_required/,
  );
});
