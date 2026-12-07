import type { Clock } from '../../conversations/application/ports/clock';
import type { IdGenerator } from '../../conversations/application/ports/id-generator';
import type {
  CurrentGrimorioRelease,
  GrimorioRelease,
  KnowledgeDocument,
  KnowledgeDocumentVersion,
} from '../domain/grimorio';
import {
  GrimorioConflictError,
  GrimorioInvalidManifestError,
  GrimorioNotFoundError,
} from './grimorio.errors';
import { normalizeKnowledge, type StructuredKnowledgeSection } from './knowledge-normalizer';
import type { GrimorioRepository } from './ports/grimorio-repository';

export class GrimorioService {
  constructor(
    private readonly repository: GrimorioRepository,
    private readonly ids: IdGenerator,
    private readonly clock: Clock,
  ) {}

  async createDocument(input: {
    curatorId: string;
    clientDocumentId: string;
    slug: string;
  }): Promise<{ created: boolean; document: KnowledgeDocument }> {
    const candidate: KnowledgeDocument = {
      id: this.ids.generate(),
      clientDocumentId: input.clientDocumentId,
      slug: input.slug,
      createdBy: input.curatorId,
      createdAt: this.clock.now(),
    };
    const result = await this.repository.createDocument(candidate);
    if (result.outcome === 'conflict') throw new GrimorioConflictError();
    return { created: result.outcome === 'created', document: result.value };
  }

  async createVersion(input: {
    curatorId: string;
    documentId: string;
    clientVersionId: string;
    title: string;
    sections: StructuredKnowledgeSection[];
    tags: string[];
    aliases: string[];
  }): Promise<{ created: boolean; version: KnowledgeDocumentVersion }> {
    if ((await this.repository.findDocument(input.documentId)) === null)
      throw new GrimorioNotFoundError();
    const normalized = normalizeKnowledge(input.sections);
    const versionNumber = (await this.repository.countDocumentVersions(input.documentId)) + 1;
    const candidate: KnowledgeDocumentVersion = {
      id: this.ids.generate(),
      clientVersionId: input.clientVersionId,
      documentId: input.documentId,
      version: versionNumber,
      title: input.title.trim(),
      ...normalized,
      tags: normalizedTerms(input.tags),
      aliases: normalizedTerms(input.aliases),
      createdBy: input.curatorId,
      createdAt: this.clock.now(),
    };
    const result = await this.repository.createVersion(candidate);
    if (result.outcome === 'conflict') throw new GrimorioConflictError();
    return { created: result.outcome === 'created', version: result.value };
  }

  async createRelease(input: {
    curatorId: string;
    clientReleaseId: string;
    versionIds: string[];
  }): Promise<{ created: boolean; release: GrimorioRelease }> {
    const unique = new Set(input.versionIds);
    if (unique.size === 0 || unique.size !== input.versionIds.length)
      throw new GrimorioInvalidManifestError();
    const versions = await this.repository.findVersions(input.versionIds);
    if (
      versions.length !== input.versionIds.length ||
      new Set(versions.map((v) => v.documentId)).size !== versions.length
    ) {
      throw new GrimorioInvalidManifestError();
    }
    const candidate: GrimorioRelease = {
      id: this.ids.generate(),
      clientReleaseId: input.clientReleaseId,
      versionIds: input.versionIds,
      status: 'draft',
      createdBy: input.curatorId,
      createdAt: this.clock.now(),
      publishedAt: null,
    };
    const result = await this.repository.createRelease(candidate);
    if (result.outcome === 'conflict') throw new GrimorioConflictError();
    return { created: result.outcome === 'created', release: result.value };
  }

  async publish(releaseId: string): Promise<CurrentGrimorioRelease> {
    const release = await this.repository.findRelease(releaseId);
    if (release === null) throw new GrimorioNotFoundError();
    const current = await this.repository.getCurrentRelease();
    if (current?.releaseId === releaseId) return current;
    if (release.status !== 'draft') throw new GrimorioConflictError();
    const now = this.clock.now();
    await this.repository.markPublished(releaseId, now);
    return this.activate(releaseId, now);
  }

  async rollback(releaseId: string): Promise<CurrentGrimorioRelease> {
    const release = await this.repository.findRelease(releaseId);
    if (release === null) throw new GrimorioNotFoundError();
    const current = await this.repository.getCurrentRelease();
    if (current?.releaseId === releaseId) return current;
    if (release.status === 'draft' || release.publishedAt === null)
      throw new GrimorioConflictError();
    const now = this.clock.now();
    await this.repository.markPublished(releaseId, now);
    return this.activate(releaseId, now);
  }

  getCurrent(): Promise<CurrentGrimorioRelease | null> {
    return this.repository.getCurrentRelease();
  }

  private async activate(releaseId: string, now: Date): Promise<CurrentGrimorioRelease> {
    const current = await this.repository.getCurrentRelease();
    if (current?.releaseId === releaseId) return current;
    const activated = await this.repository.activateRelease(releaseId, current?.revision ?? 0, now);
    if (activated === null) {
      const latest = await this.repository.getCurrentRelease();
      if (latest?.releaseId === releaseId) return latest;
      throw new GrimorioConflictError();
    }
    if (current !== null) await this.repository.markSuperseded(current.releaseId);
    return activated;
  }
}

function normalizedTerms(values: string[]): string[] {
  return [...new Set(values.map((value) => value.trim().toLowerCase()).filter(Boolean))];
}
