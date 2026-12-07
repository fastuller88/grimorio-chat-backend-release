const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { createHash } = require('node:crypto');
const { spawnSync } = require('node:child_process');
const loader = path.resolve(__dirname, '../../dist/definition-contract/load-definition.js');
const hash = (bytes) => createHash('sha256').update(bytes).digest('hex');
function fixture() {
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'neutral-artifact-')));
  const code = 'exports.prepare = input => input;\n';
  fs.writeFileSync(path.join(root, 'entry.js'), code);
  const manifest = {
    contractVersion: 1,
    files: { 'entry.js': hash(code) },
    modules: { 'synthetic/context': 'entry.js' },
  };
  return { root, manifest };
}
function writeManifest(f) {
  const text = JSON.stringify(f.manifest);
  fs.writeFileSync(path.join(f.root, 'manifest.json'), text);
  return hash(text);
}
function execute(f, digest) {
  return spawnSync(
    process.execPath,
    [
      '-e',
      `
    try {
      require(process.argv[1]).loadDefinition(process.argv[2], process.argv[3]);
      const registry = require(require('node:path').join(require('node:path').dirname(process.argv[1]), 'definition-bindings.js'));
      const input = Object.freeze({ text: '  synthetic\\r\\n' });
      if (registry.getDefinitionBinding('synthetic/context', 'prepare')(input) !== input) process.exit(3);
      process.stdout.write('verified');
    } catch { process.stdout.write('rejected'); process.exitCode = 2; }
  `,
      loader,
      f.root,
      digest,
    ],
    { encoding: 'utf8' },
  );
}
function check(name, mutate, valid = false) {
  test(name, () => {
    const f = fixture();
    try {
      let digest = writeManifest(f);
      digest = mutate(f, digest) ?? digest;
      const result = execute(f, digest);
      assert.equal(result.status, valid ? 0 : 2);
      assert.equal(result.stdout, valid ? 'verified' : 'rejected');
      assert.equal(result.stderr, '');
    } finally {
      fs.rmSync(f.root, { recursive: true, force: true });
    }
  });
}
check(
  'loads an externally pinned synthetic artifact and preserves request identity',
  () => undefined,
  true,
);
check('rejects wrong external digest', () => '0'.repeat(64));
check('rejects modified executable bytes', (f) => {
  fs.appendFileSync(path.join(f.root, 'entry.js'), '// changed');
});
check('rejects unlisted extra files', (f) => {
  fs.writeFileSync(path.join(f.root, 'extra.txt'), 'synthetic');
});
check('rejects incompatible contract before import', (f) => {
  f.manifest.contractVersion = 2;
  return writeManifest(f);
});
check('rejects module not covered by file inventory', (f) => {
  f.manifest.modules['synthetic/context'] = 'not-listed.js';
  return writeManifest(f);
});
check('rejects traversal', (f) => {
  f.manifest.files['../outside.js'] = '0'.repeat(64);
  return writeManifest(f);
});
check('rejects executable symlink', (f) => {
  fs.renameSync(path.join(f.root, 'entry.js'), path.join(f.root, 'actual.js'));
  fs.symlinkSync('actual.js', path.join(f.root, 'entry.js'));
});
check('rejects missing manifest', (f) => {
  fs.unlinkSync(path.join(f.root, 'manifest.json'));
});

test('application compatibility modules fail closed when no definition is installed', () => {
  const target = path.resolve(
    __dirname,
    '../../dist/modules/inference/application/model-request-preparer.js',
  );
  const result = spawnSync(
    process.execPath,
    [
      '-e',
      `try { require(process.argv[1]); process.exitCode = 3; } catch(error) { if(error.message !== 'definition_required') throw error; }`,
      target,
    ],
    { encoding: 'utf8' },
  );
  assert.equal(result.status, 0);
  assert.equal(result.stdout, '');
  assert.equal(result.stderr, '');
});

test('redacts malformed manifest contents and local paths from loader errors', () => {
  const f = fixture();
  try {
    const malformed = '{"synthetic-private-marker": invalid}';
    fs.writeFileSync(path.join(f.root, 'manifest.json'), malformed);
    const result = spawnSync(
      process.execPath,
      [
        '-e',
        `
      try { require(process.argv[1]).loadDefinition(process.argv[2], process.argv[3]); process.exitCode = 3; }
      catch (error) { process.stdout.write(error.message); }
    `,
        loader,
        f.root,
        hash(malformed),
      ],
      { encoding: 'utf8' },
    );
    assert.equal(result.status, 0);
    assert.equal(result.stdout, 'definition_artifact_invalid');
    assert.equal(result.stderr, '');
  } finally {
    fs.rmSync(f.root, { recursive: true, force: true });
  }
});
