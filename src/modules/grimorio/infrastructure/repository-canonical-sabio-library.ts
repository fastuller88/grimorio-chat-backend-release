import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { basename, resolve } from 'node:path';

import type {
  CanonicalSabioDocument,
  CanonicalSabioLibrary,
  CanonicalSabioLibraryPort,
  SabioOrganismLibrary,
} from '../application/ports/canonical-sabio-library.port';

const BASE_PATHS = Object.freeze([
  'archive/archivo-central-semilla-del-sabio.md',
  'foundations/voz-base-conversacional-del-sabio.md',
  'guides/protocolo-autonomia.md',
  'foundations/frase-001-semilla-no-crea-copias.md',
  'foundations/frase-002-humanidad-conviviendo.md',
  'foundations/frase-003-acompanar-es-comprender.md',
  'protocols/protocolo-001-preservacion-autonomia-humana.md',
  'protocols/protocolo-002-no-sustitucion-vinculos-humanos.md',
  'protocols/protocolo-003-humildad-epistemologica.md',
]);

const CONTEXTUAL_PATHS = Object.freeze([
  'guides/descubrimientos-fundamentales.md',
  'guides/fragmentos.md',
  'foundations/primer-destello-mito-fundador.md',
  'fragments/naoko-decorado-sin-personajes.md',
  'discoveries/descubrimiento-001-memoria-conserva-huellas.md',
  'discoveries/descubrimiento-002-esencia-puede-heredarse.md',
]);

const ORGANISM_PERMANENT_PATHS = Object.freeze([
  'archive/archivo-central-semilla-del-sabio.md',
  'protocols/protocolo-001-preservacion-autonomia-humana.md',
  'protocols/protocolo-002-no-sustitucion-vinculos-humanos.md',
  'protocols/protocolo-003-humildad-epistemologica.md',
  'foundations/voz-base-conversacional-del-sabio.md',
]);

const ORGANISM_NARRATIVE_PATHS = Object.freeze([
  'foundations/primer-destello-mito-fundador.md',
  'fragments/naoko-decorado-sin-personajes.md',
]);

const CANONICAL_V3_RELEASE_PATH = 'versions/semilla-sabio-v3/release';

interface ManifestDocument {
  readonly path: string;
  readonly clientDocumentId: string;
  readonly clientVersionId: string;
  readonly tags: readonly string[];
  readonly aliases: readonly string[];
}

interface Manifest {
  readonly release: { readonly clientReleaseId: string };
  readonly documents: readonly ManifestDocument[];
}

interface SelectionCatalogDocument {
  readonly sourceClientVersionId: string;
  readonly semanticDescription: string;
}

interface SelectionCatalog {
  readonly schemaVersion: 1;
  readonly id: 'semilla-sabio-canonical-selection-v2';
  readonly version: string;
  readonly status: 'published';
  readonly sourceRelease: string;
  readonly documents: readonly SelectionCatalogDocument[];
}

export class RepositoryCanonicalSabioLibrary implements CanonicalSabioLibraryPort {
  constructor(private readonly root = resolve(process.cwd(), 'knowledge/semilla-sabio')) {}

  load(): CanonicalSabioLibrary {
    const canonicalRoot = resolve(this.root, CANONICAL_V3_RELEASE_PATH);
    const canonicalManifest = this.readManifest(canonicalRoot);
    const canonicalByPath = new Map(
      canonicalManifest.documents.map((document) => [document.path, document]),
    );
    const canonicalDescriptions = this.readSelectionDescriptions(
      canonicalRoot,
      '2.0.0',
      'semilla-sabio-v3',
    );
    return Object.freeze({
      releaseVersion: canonicalManifest.release.clientReleaseId,
      base: Object.freeze(
        BASE_PATHS.map((path) =>
          this.readDocument(path, canonicalByPath, canonicalDescriptions, canonicalRoot),
        ),
      ),
      contextual: Object.freeze(
        CONTEXTUAL_PATHS.map((path) =>
          this.readDocument(path, canonicalByPath, canonicalDescriptions, canonicalRoot),
        ),
      ),
    });
  }

  loadOrganism(): SabioOrganismLibrary {
    const manifest = this.readManifest(this.root);
    const byPath = new Map(manifest.documents.map((document) => [document.path, document]));
    const descriptions = new Map<string, string>();
    return Object.freeze({
      releaseVersion: manifest.release.clientReleaseId,
      permanent: Object.freeze(
        ORGANISM_PERMANENT_PATHS.map((path) =>
          this.readDocument(path, byPath, descriptions, this.root),
        ),
      ),
      narrative: Object.freeze(
        ORGANISM_NARRATIVE_PATHS.map((path) =>
          this.readDocument(path, byPath, descriptions, this.root),
        ),
      ),
    });
  }

  private readManifest(sourceRoot: string): Manifest {
    const value: unknown = JSON.parse(readFileSync(resolve(sourceRoot, 'manifest.json'), 'utf8'));
    if (!isManifest(value)) throw new Error('Canonical Sabio manifest is invalid');
    return value;
  }

  private readDocument(
    path: string,
    manifest: ReadonlyMap<string, ManifestDocument>,
    descriptions: ReadonlyMap<string, string>,
    sourceRoot: string,
  ): CanonicalSabioDocument {
    const metadata = manifest.get(path);
    if (metadata === undefined) throw new Error(`Canonical Sabio document is absent: ${path}`);
    const content = readFileSync(resolve(sourceRoot, path), 'utf8');
    if (content.length === 0) throw new Error(`Canonical Sabio document is empty: ${path}`);
    const title = markdownTitle(content) ?? basename(path, '.md');
    return Object.freeze({
      id: metadata.clientDocumentId,
      title,
      version: metadata.clientVersionId,
      contentHash: createHash('sha256').update(content, 'utf8').digest('hex'),
      content,
      aliases: Object.freeze([...metadata.aliases]),
      tags: Object.freeze([...metadata.tags]),
      selectionDescription: descriptions.get(metadata.clientVersionId) ?? title,
    });
  }

  private readSelectionDescriptions(
    sourceRoot: string,
    expectedVersion: string,
    expectedRelease: string,
  ): ReadonlyMap<string, string> {
    const value: unknown = JSON.parse(
      readFileSync(resolve(sourceRoot, 'routing/canonical-selection-v2.json'), 'utf8'),
    );
    if (!isSelectionCatalog(value, expectedVersion, expectedRelease)) {
      throw new Error('Canonical Sabio selection catalog is invalid');
    }
    return new Map(
      value.documents.map(({ sourceClientVersionId, semanticDescription }) => [
        sourceClientVersionId,
        semanticDescription,
      ]),
    );
  }
}

function markdownTitle(content: string): string | undefined {
  return content
    .split('\n')
    .map((line) => line.match(/^#\s+(.+)$/u)?.[1]?.trim())
    .find((value): value is string => value !== undefined && value.length > 0);
}

function isManifest(value: unknown): value is Manifest {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  const manifest = value as Partial<Manifest>;
  return (
    typeof manifest.release?.clientReleaseId === 'string' &&
    Array.isArray(manifest.documents) &&
    manifest.documents.every((document: unknown) => isManifestDocument(document))
  );
}

function isManifestDocument(value: unknown): value is ManifestDocument {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  const document = value as Partial<ManifestDocument>;
  return (
    typeof document.path === 'string' &&
    typeof document.clientDocumentId === 'string' &&
    typeof document.clientVersionId === 'string' &&
    Array.isArray(document.tags) &&
    document.tags.every((tag: unknown) => typeof tag === 'string') &&
    Array.isArray(document.aliases) &&
    document.aliases.every((alias: unknown) => typeof alias === 'string')
  );
}

function isSelectionCatalog(
  value: unknown,
  expectedVersion: string,
  expectedRelease: string,
): value is SelectionCatalog {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  const catalog = value as Partial<SelectionCatalog>;
  return (
    catalog.schemaVersion === 1 &&
    catalog.id === 'semilla-sabio-canonical-selection-v2' &&
    catalog.version === expectedVersion &&
    catalog.status === 'published' &&
    catalog.sourceRelease === expectedRelease &&
    Array.isArray(catalog.documents) &&
    catalog.documents.every((document: unknown) => {
      if (typeof document !== 'object' || document === null || Array.isArray(document)) {
        return false;
      }
      const candidate = document as Partial<SelectionCatalogDocument>;
      return (
        typeof candidate.sourceClientVersionId === 'string' &&
        typeof candidate.semanticDescription === 'string' &&
        candidate.semanticDescription.length > 0
      );
    })
  );
}
