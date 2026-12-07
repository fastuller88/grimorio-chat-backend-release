const assert = require('node:assert/strict');
const { test } = require('node:test');
const {
  bindModelRequestPreparer,
} = require('../../artifacts/definition-contract/definition-contract/model-request-preparer.js');

test('preparation binding preserves receiver, inputs, output and repeated calls', () => {
  const input = Object.freeze({ text: '  Unicode 雪\r\n', optional: undefined });
  const output = Object.freeze({ instructions: '\r\n  keep', messages: [], optional: undefined });
  let calls = 0;
  const definition = {
    policy: 'synthetic-policy',
    prepare(value) {
      assert.strictEqual(this, definition);
      assert.strictEqual(value, input);
      calls++;
      return output;
    },
  };
  const bound = bindModelRequestPreparer(definition);
  assert.equal(bound.policy, 'synthetic-policy');
  assert.strictEqual(bound.prepare(input), output);
  assert.strictEqual(bound.prepare(input), output);
  assert.equal(calls, 2);
  assert.ok(Object.hasOwn(output, 'optional'));
});

test('preparation binding retains a lazy policy getter and performs no eager work', () => {
  let reads = 0;
  const bound = bindModelRequestPreparer({
    get policy() {
      reads++;
      return 'synthetic';
    },
    prepare() {
      throw new Error('not requested');
    },
  });
  assert.equal(reads, 0);
  assert.equal(bound.policy, 'synthetic');
  assert.equal(reads, 1);
});

test('preparation failures remain the exact original exception with no fallback', () => {
  const failure = new Error('synthetic preparation failure');
  let calls = 0;
  const bound = bindModelRequestPreparer({
    policy: 'synthetic',
    prepare() {
      calls++;
      throw failure;
    },
  });
  assert.throws(
    () => bound.prepare({}),
    (error) => error === failure,
  );
  assert.equal(calls, 1);
});
