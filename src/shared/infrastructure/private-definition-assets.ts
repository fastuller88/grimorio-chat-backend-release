import { createHash } from 'node:crypto';
import { lstatSync, readFileSync, readdirSync } from 'node:fs';
import { isAbsolute, join, resolve } from 'node:path';

interface Asset {
  readonly path: string;
  readonly sha256: string;
  readonly bytes: number;
}
interface AssetManifest {
  readonly schemaVersion: 1;
  readonly contractVersion: 1;
  readonly kind: 'assistant-knowledge-assets';
  readonly assets: readonly Asset[];
}

/** Transitional asset-only package. Missing configuration retains the original bundled loader. */
export function resolvePrivateDefinitionAssets(
  packagePath: string | undefined,
  expectedDigest: string | undefined,
): string | undefined {
  if (packagePath === undefined && expectedDigest === undefined) return undefined;
  try {
    if (!packagePath || !isAbsolute(packagePath) || !expectedDigest?.match(/^[a-f0-9]{64}$/u))
      throw new Error();
    const root = resolve(packagePath);
    if (!lstatSync(root).isDirectory() || lstatSync(root).isSymbolicLink()) throw new Error();
    const manifestPath = join(root, 'manifest.json');
    if (!lstatSync(manifestPath).isFile() || lstatSync(manifestPath).isSymbolicLink())
      throw new Error();
    const bytes = readFileSync(manifestPath);
    if (digest(bytes) !== expectedDigest) throw new Error();
    const manifest: unknown = JSON.parse(bytes.toString('utf8'));
    if (!isManifest(manifest)) throw new Error();
    const files = collectFiles(root);
    const declared = new Set(manifest.assets.map((asset) => asset.path));
    if (declared.size !== manifest.assets.length || files.length !== declared.size + 1)
      throw new Error();
    for (const file of files) {
      if (file !== 'manifest.json' && !declared.has(file)) throw new Error();
    }
    for (const asset of manifest.assets) {
      if (!files.includes(asset.path)) throw new Error();
      const content = readFileSync(join(root, asset.path));
      if (content.byteLength !== asset.bytes || digest(content) !== asset.sha256) throw new Error();
    }
    return join(root, 'assets/knowledge/semilla-sabio');
  } catch {
    // No paths, document names, file contents or native filesystem errors escape startup.
    throw new Error('Private definition asset package is missing, incompatible or invalid');
  }
}

function digest(bytes: Buffer): string {
  return createHash('sha256').update(bytes).digest('hex');
}

function collectFiles(root: string, prefix = ''): string[] {
  return readdirSync(join(root, prefix)).flatMap((name) => {
    const relative = prefix ? `${prefix}/${name}` : name;
    const entry = lstatSync(join(root, relative));
    if (entry.isSymbolicLink()) throw new Error();
    if (entry.isDirectory()) return collectFiles(root, relative);
    if (!entry.isFile()) throw new Error();
    return [relative];
  });
}

function isManifest(value: unknown): value is AssetManifest {
  if (!value || typeof value !== 'object') return false;
  const manifest = value as Partial<AssetManifest>;
  return (
    manifest.schemaVersion === 1 &&
    manifest.contractVersion === 1 &&
    manifest.kind === 'assistant-knowledge-assets' &&
    Array.isArray(manifest.assets) &&
    manifest.assets.length > 0 &&
    manifest.assets.every((asset: unknown) => {
      if (!asset || typeof asset !== 'object') return false;
      const item = asset as Partial<Asset>;
      return (
        typeof item.path === 'string' &&
        item.path.startsWith('assets/knowledge/semilla-sabio/') &&
        !item.path.includes('\\') &&
        item.path
          .split('/')
          .every((segment) => segment !== '' && segment !== '.' && segment !== '..') &&
        typeof item.sha256 === 'string' &&
        /^[a-f0-9]{64}$/u.test(item.sha256) &&
        Number.isSafeInteger(item.bytes) &&
        (item.bytes ?? -1) >= 0
      );
    })
  );
}
