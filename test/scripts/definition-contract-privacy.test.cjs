const assert = require('node:assert/strict');
const { test } = require('node:test');
const { inspectDeclaration } = require('../../scripts/check-definition-contract-privacy.cjs');
for (const [label, source, rule] of [
  [
    'short initializer',
    'export declare const CONTENT = "synthetic text";',
    'declaration-initializer',
  ],
  ['numeric initializer', 'export declare const LIMIT = 12;', 'declaration-initializer'],
  ['typed numeric constant', 'export declare const LIMIT: 12;', 'constant-numeric-value'],
  ['typed constant', 'export declare const CONTENT: "synthetic text";', 'constant-string-value'],
  ['long literal', `export interface X { note: "${'synthetic '.repeat(10)}"; }`, 'embedded-prose'],
  [
    'content property',
    'export interface X { content: "synthetic text"; }',
    'literal-content-or-configuration',
  ],
  ['model', 'export interface X { model: "synthetic-model"; }', 'literal-content-or-configuration'],
  [
    'tokens',
    'export interface X { maxOutputTokens: 100 | 200; }',
    'literal-content-or-configuration',
  ],
  ['expression', 'export default "synthetic text";', 'exported-value-expression'],
  ['enum', 'export declare enum X { value = "synthetic" }', 'enum-initializer'],
]) {
  test(`rejects ${label} without echoing content`, () => {
    const findings = inspectDeclaration(source);
    assert.ok(findings.some((f) => f.rule === rule));
    assert.ok(!JSON.stringify(findings).includes('synthetic'));
  });
}
test('accepts structural declarations and technical discriminators', () => {
  assert.deepEqual(
    inspectDeclaration(
      'export declare const CONTENT: string; export interface X { kind: "message" | "image"; content: string; maxOutputTokens: number; model: string; }',
    ),
    [],
  );
});

test('accepts nested provider schemas and explicit absence without treating them as prose', () => {
  assert.deepEqual(
    inspectDeclaration(
      'export interface X { text: { format: { type: "json_schema" } }; primaryModel: null; content: readonly { type: "input_text"; text: string }[]; }',
    ),
    [],
  );
});

test('allows a numeric protocol schema version, not a private numeric setting', () => {
  assert.deepEqual(inspectDeclaration('export declare const RECORD_SCHEMA_VERSION: 1;'), []);
  assert.ok(inspectDeclaration('export declare const PRIVATE_LIMIT: 12;').length > 0);
});
