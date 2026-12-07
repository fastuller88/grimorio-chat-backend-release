import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';

import type { CreateResult, GrimorioRepository } from '../../application/ports/grimorio-repository';
import type {
  CurrentGrimorioRelease,
  GrimorioRelease,
  KnowledgeDocument,
  KnowledgeDocumentVersion,
} from '../../domain/grimorio';
import {
  GrimorioReleaseRecord,
  GrimorioStateRecord,
  KnowledgeDocumentRecord,
  KnowledgeDocumentVersionRecord,
} from './grimorio.schemas';

@Injectable()
export class MongooseGrimorioRepository implements GrimorioRepository {
  constructor(
    @InjectModel(KnowledgeDocumentRecord.name)
    private readonly documents: Model<KnowledgeDocumentRecord>,
    @InjectModel(KnowledgeDocumentVersionRecord.name)
    private readonly versions: Model<KnowledgeDocumentVersionRecord>,
    @InjectModel(GrimorioReleaseRecord.name)
    private readonly releases: Model<GrimorioReleaseRecord>,
    @InjectModel(GrimorioStateRecord.name) private readonly states: Model<GrimorioStateRecord>,
  ) {}

  async createDocument(value: KnowledgeDocument): Promise<CreateResult<KnowledgeDocument>> {
    const prior = await this.documents.findOne({ clientDocumentId: value.clientDocumentId }).exec();
    if (prior !== null) {
      return prior.slug === value.slug
        ? { outcome: 'existing', value: this.mapDocument(prior) }
        : { outcome: 'conflict' };
    }
    try {
      return {
        outcome: 'created',
        value: this.mapDocument(
          await this.documents.create({
            _id: value.id,
            clientDocumentId: value.clientDocumentId,
            slug: value.slug,
            createdBy: value.createdBy,
            createdAt: value.createdAt,
          }),
        ),
      };
    } catch (error: unknown) {
      if (!isDuplicate(error)) throw error;
      const existing = await this.documents
        .findOne({ clientDocumentId: value.clientDocumentId })
        .exec();
      return existing !== null && existing.slug === value.slug
        ? { outcome: 'existing', value: this.mapDocument(existing) }
        : { outcome: 'conflict' };
    }
  }

  async findDocument(id: string): Promise<KnowledgeDocument | null> {
    const value = await this.documents.findById(id).exec();
    return value === null ? null : this.mapDocument(value);
  }

  countDocumentVersions(documentId: string): Promise<number> {
    return this.versions.countDocuments({ documentId }).exec();
  }

  async createVersion(
    value: KnowledgeDocumentVersion,
  ): Promise<CreateResult<KnowledgeDocumentVersion>> {
    const prior = await this.versions.findOne({ clientVersionId: value.clientVersionId }).exec();
    if (prior !== null) {
      return prior.documentId === value.documentId && prior.sourceChecksum === value.sourceChecksum
        ? { outcome: 'existing', value: this.mapVersion(prior) }
        : { outcome: 'conflict' };
    }
    try {
      return {
        outcome: 'created',
        value: this.mapVersion(
          await this.versions.create({
            _id: value.id,
            clientVersionId: value.clientVersionId,
            documentId: value.documentId,
            version: value.version,
            title: value.title,
            normalizedText: value.normalizedText,
            sourceChecksum: value.sourceChecksum,
            tags: value.tags,
            aliases: value.aliases,
            chunks: value.chunks,
            createdBy: value.createdBy,
            createdAt: value.createdAt,
          }),
        ),
      };
    } catch (error: unknown) {
      if (!isDuplicate(error)) throw error;
      const existing = await this.versions
        .findOne({ clientVersionId: value.clientVersionId })
        .exec();
      return existing !== null &&
        existing.documentId === value.documentId &&
        existing.sourceChecksum === value.sourceChecksum
        ? { outcome: 'existing', value: this.mapVersion(existing) }
        : { outcome: 'conflict' };
    }
  }

  async findVersions(ids: string[]): Promise<KnowledgeDocumentVersion[]> {
    if (ids.length === 0) return [];
    return (await this.versions.find({ _id: { $in: ids } }).exec()).map((v) => this.mapVersion(v));
  }

  async createRelease(value: GrimorioRelease): Promise<CreateResult<GrimorioRelease>> {
    const prior = await this.releases.findOne({ clientReleaseId: value.clientReleaseId }).exec();
    if (prior !== null) {
      return sameStrings(prior.versionIds, value.versionIds)
        ? { outcome: 'existing', value: this.mapRelease(prior) }
        : { outcome: 'conflict' };
    }
    try {
      return {
        outcome: 'created',
        value: this.mapRelease(
          await this.releases.create({
            _id: value.id,
            clientReleaseId: value.clientReleaseId,
            versionIds: value.versionIds,
            status: value.status,
            createdBy: value.createdBy,
            createdAt: value.createdAt,
            publishedAt: value.publishedAt,
          }),
        ),
      };
    } catch (error: unknown) {
      if (!isDuplicate(error)) throw error;
      const existing = await this.releases
        .findOne({ clientReleaseId: value.clientReleaseId })
        .exec();
      return existing !== null && sameStrings(existing.versionIds, value.versionIds)
        ? { outcome: 'existing', value: this.mapRelease(existing) }
        : { outcome: 'conflict' };
    }
  }

  async findRelease(id: string): Promise<GrimorioRelease | null> {
    const value = await this.releases.findById(id).exec();
    return value === null ? null : this.mapRelease(value);
  }

  async getCurrentRelease(): Promise<CurrentGrimorioRelease | null> {
    const value = await this.states.findById('current').exec();
    return value === null
      ? null
      : { releaseId: value.releaseId, revision: value.revision, activatedAt: value.activatedAt };
  }

  async activateRelease(
    releaseId: string,
    expectedRevision: number,
    activatedAt: Date,
  ): Promise<CurrentGrimorioRelease | null> {
    try {
      const value = await this.states
        .findOneAndUpdate(
          { _id: 'current', revision: expectedRevision },
          { $set: { releaseId, activatedAt }, $inc: { revision: 1 } },
          { upsert: expectedRevision === 0, returnDocument: 'after' },
        )
        .exec();
      return value === null
        ? null
        : { releaseId: value.releaseId, revision: value.revision, activatedAt: value.activatedAt };
    } catch (error: unknown) {
      if (isDuplicate(error)) return null;
      throw error;
    }
  }

  async markPublished(id: string, publishedAt: Date): Promise<GrimorioRelease | null> {
    const value = await this.releases
      .findOneAndUpdate(
        { _id: id, status: { $in: ['draft', 'superseded'] } },
        [
          {
            $set: {
              status: 'published',
              publishedAt: { $ifNull: ['$publishedAt', publishedAt] },
            },
          },
        ],
        { returnDocument: 'after', updatePipeline: true },
      )
      .exec();
    if (value !== null) return this.mapRelease(value);
    return this.findRelease(id);
  }

  async markSuperseded(id: string): Promise<void> {
    await this.releases
      .updateOne({ _id: id, status: 'published' }, { $set: { status: 'superseded' } })
      .exec();
  }

  private mapDocument(v: KnowledgeDocumentRecord): KnowledgeDocument {
    return {
      id: v._id,
      clientDocumentId: v.clientDocumentId,
      slug: v.slug,
      createdBy: v.createdBy,
      createdAt: v.createdAt,
    };
  }
  private mapVersion(v: KnowledgeDocumentVersionRecord): KnowledgeDocumentVersion {
    return {
      id: v._id,
      clientVersionId: v.clientVersionId,
      documentId: v.documentId,
      version: v.version,
      title: v.title,
      normalizedText: v.normalizedText,
      sourceChecksum: v.sourceChecksum,
      tags: [...v.tags],
      aliases: [...v.aliases],
      chunks: v.chunks.map((c) => ({
        id: c.id,
        headingPath: [...c.headingPath],
        ordinal: c.ordinal,
        content: c.content,
        checksum: c.checksum,
        estimatedTokens: c.estimatedTokens,
      })),
      createdBy: v.createdBy,
      createdAt: v.createdAt,
    };
  }
  private mapRelease(v: GrimorioReleaseRecord): GrimorioRelease {
    return {
      id: v._id,
      clientReleaseId: v.clientReleaseId,
      versionIds: [...v.versionIds],
      status: v.status,
      createdBy: v.createdBy,
      createdAt: v.createdAt,
      publishedAt: v.publishedAt,
    };
  }
}

function isDuplicate(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === 11000;
}
function sameStrings(a: string[], b: string[]): boolean {
  return a.length === b.length && a.every((value, index) => value === b[index]);
}
