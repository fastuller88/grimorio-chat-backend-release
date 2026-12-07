import type {
  CurrentGrimorioRelease,
  GrimorioRelease,
  KnowledgeDocument,
  KnowledgeDocumentVersion,
} from '../../domain/grimorio';

export const GRIMORIO_REPOSITORY = Symbol('GRIMORIO_REPOSITORY');

export type CreateResult<T> =
  { outcome: 'created'; value: T } | { outcome: 'existing'; value: T } | { outcome: 'conflict' };

export interface GrimorioRepository {
  createDocument(document: KnowledgeDocument): Promise<CreateResult<KnowledgeDocument>>;
  findDocument(documentId: string): Promise<KnowledgeDocument | null>;
  countDocumentVersions(documentId: string): Promise<number>;
  createVersion(version: KnowledgeDocumentVersion): Promise<CreateResult<KnowledgeDocumentVersion>>;
  findVersions(versionIds: string[]): Promise<KnowledgeDocumentVersion[]>;
  createRelease(release: GrimorioRelease): Promise<CreateResult<GrimorioRelease>>;
  findRelease(releaseId: string): Promise<GrimorioRelease | null>;
  getCurrentRelease(): Promise<CurrentGrimorioRelease | null>;
  activateRelease(
    releaseId: string,
    expectedRevision: number,
    activatedAt: Date,
  ): Promise<CurrentGrimorioRelease | null>;
  markPublished(releaseId: string, publishedAt: Date): Promise<GrimorioRelease | null>;
  markSuperseded(releaseId: string): Promise<void>;
}
