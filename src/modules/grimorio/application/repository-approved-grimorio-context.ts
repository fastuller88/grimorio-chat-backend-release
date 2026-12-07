import type {
  ApprovedGrimorioContextDocument,
  ApprovedGrimorioContextMode,
  ApprovedGrimorioContextPort,
} from './ports/approved-grimorio-context.port';
import type { GrimorioRepository } from './ports/grimorio-repository';
import { PUBLISHED_OSTAR_CONTEXT_CATALOG } from './published-ostar-context-catalog';

const APPROVAL_TAGS: Readonly<Record<string, ApprovedGrimorioContextMode>> = Object.freeze({
  'ostar:approved-distillation': 'distillation',
  'ostar:approved-exact-fragment': 'exact-fragment',
});

export class RepositoryApprovedGrimorioContext implements ApprovedGrimorioContextPort {
  constructor(
    private readonly grimorio: GrimorioRepository,
    private readonly catalog: readonly ApprovedGrimorioContextDocument[] = PUBLISHED_OSTAR_CONTEXT_CATALOG,
  ) {}

  async readApproved(asOf: Date): Promise<readonly ApprovedGrimorioContextDocument[]> {
    const publishedCatalog = this.catalog.filter(
      (document) => document.status === 'published' && document.availableFrom <= asOf,
    );
    const current = await this.grimorio.getCurrentRelease();
    if (current === null || current.activatedAt > asOf) return Object.freeze(publishedCatalog);
    const release = await this.grimorio.findRelease(current.releaseId);
    if (
      release === null ||
      release.publishedAt === null ||
      release.publishedAt > asOf ||
      !['published', 'superseded'].includes(release.status)
    ) {
      return Object.freeze(publishedCatalog);
    }
    const versions = await this.grimorio.findVersions(release.versionIds);
    return Object.freeze(
      [
        ...publishedCatalog,
        ...versions.flatMap((version) => {
          const mode = resolveMode(version.tags);
          if (mode === undefined || version.createdAt > asOf) return [];
          return version.chunks.map((chunk) =>
            Object.freeze({
              id: chunk.id,
              title: version.title,
              aliases: Object.freeze([...version.aliases]),
              tags: Object.freeze([...version.tags]),
              semanticDescription: `Fragmento aprobado de ${version.title}.`,
              releaseId: release.id,
              releaseVersion: release.clientReleaseId,
              documentVersionId: version.id,
              mode,
              status: 'published' as const,
              version: version.version,
              content: chunk.content,
              contentHash: chunk.checksum,
              sourceProvenance: Object.freeze({
                kind: 'published-grimorio-document' as const,
                source: `${release.clientReleaseId}:${version.clientVersionId}:${chunk.id}`,
              }),
              availableFrom: version.createdAt,
              trust:
                mode === 'distillation'
                  ? ('human-approved-distillation' as const)
                  : ('human-approved-exact-fragment' as const),
            }),
          );
        }),
      ].sort((left, right) => left.id.localeCompare(right.id)),
    );
  }
}

function resolveMode(tags: readonly string[]): ApprovedGrimorioContextMode | undefined {
  const modes = tags.flatMap((tag) => {
    const mode = APPROVAL_TAGS[tag];
    return mode === undefined ? [] : [mode];
  });
  return modes.length === 1 ? modes[0] : undefined;
}
