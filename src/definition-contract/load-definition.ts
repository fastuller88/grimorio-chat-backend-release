import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, lstatSync, realpathSync } from 'node:fs';
import { resolve, relative, isAbsolute, sep } from 'node:path';
import { createRequire } from 'node:module';
import { installDefinitionBindings } from './definition-bindings';

interface RuntimeManifest {
  contractVersion: 1;
  files: Record<string, string>;
  modules: Record<string, string>;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Load only a trusted, externally pinned, read-only local artifact before application imports. */
export function loadDefinition(root: string, expectedManifestSha256: string): void {
  try {
    verifyAndInstallDefinition(root, expectedManifestSha256);
  } catch {
    throw new Error('definition_artifact_invalid');
  }
}

function verifyAndInstallDefinition(root: string, expectedManifestSha256: string): void {
  const fail = (): never => {
    throw new Error('definition_artifact_invalid');
  };
  if (!/^[a-f0-9]{64}$/.test(expectedManifestSha256)) fail();
  const base = resolve(root);
  if (realpathSync(base) !== base) fail();
  const contained = (name: string): string => {
    if (
      isAbsolute(name) ||
      name.includes('\\') ||
      name.split('/').some((p) => p === '..' || p === '.' || p === '')
    )
      fail();
    const file = resolve(base, name);
    const rel = relative(base, file);
    if (
      rel.startsWith(`..${sep}`) ||
      rel === '..' ||
      isAbsolute(rel) ||
      realpathSync(file) !== file
    )
      fail();
    if (!lstatSync(file).isFile()) fail();
    return file;
  };
  const bytes = readFileSync(contained('manifest.json'));
  if (createHash('sha256').update(bytes).digest('hex') !== expectedManifestSha256) fail();
  const parsed: unknown = JSON.parse(bytes.toString('utf8'));
  if (
    !isRecord(parsed) ||
    parsed.contractVersion !== 1 ||
    !isRecord(parsed.files) ||
    !isRecord(parsed.modules)
  )
    fail();
  const manifest = parsed as RuntimeManifest;
  const files = Object.entries(manifest.files);
  if (files.length === 0 || Object.keys(manifest.modules).length === 0) fail();
  for (const [name, digest] of files) {
    if (typeof digest !== 'string' || !/^[a-f0-9]{64}$/.test(digest)) fail();
    if (
      createHash('sha256')
        .update(readFileSync(contained(name)))
        .digest('hex') !== digest
    )
      fail();
  }
  const inventory = (directory: string): string[] =>
    readdirSync(directory).flatMap((name) => {
      const file = resolve(directory, name);
      const stat = lstatSync(file);
      if (stat.isSymbolicLink()) fail();
      return stat.isDirectory() ? inventory(file) : [relative(base, file).split(sep).join('/')];
    });
  const actual = inventory(base)
    .filter((name) => name !== 'manifest.json')
    .sort();
  if (JSON.stringify(actual) !== JSON.stringify(files.map(([name]) => name).sort())) fail();
  for (const [id, name] of Object.entries(manifest.modules)) {
    if (
      !/^[a-zA-Z0-9_/-]+(?:\.[a-zA-Z0-9_-]+)*$/.test(id) ||
      typeof name !== 'string' ||
      !name.endsWith('.js') ||
      !Object.hasOwn(manifest.files, name)
    )
      fail();
  }
  const requireModule = createRequire(resolve(base, 'manifest.json'));
  const modules: Record<string, Readonly<Record<string, unknown>>> = Object.create(null) as Record<
    string,
    Readonly<Record<string, unknown>>
  >;
  for (const [id, name] of Object.entries(manifest.modules)) {
    const value: unknown = requireModule(contained(name));
    if (!isRecord(value)) fail();
    modules[id] = value as Readonly<Record<string, unknown>>;
  }
  installDefinitionBindings(modules);
}

export function loadDefinitionFromEnvironment(): void {
  const root = process.env.ASSISTANT_DEFINITION_PATH;
  const digest = process.env.ASSISTANT_DEFINITION_MANIFEST_SHA256;
  if (!root || !digest) throw new Error('definition_required');
  loadDefinition(root, digest);
}
