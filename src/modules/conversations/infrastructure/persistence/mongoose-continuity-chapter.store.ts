import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';

import {
  CONTINUITY_CHAPTER_RETENTION_LIMIT,
  type AppendContinuityChapterResult,
  type ContinuityChapterRecord,
  type ContinuityChapterStorePort,
} from '../../application/continuity-chapter-store.port';
import { ContinuityChapterSetDocument } from './continuity-chapter-set.schema';

@Injectable()
export class MongooseContinuityChapterStore implements ContinuityChapterStorePort {
  constructor(
    @InjectModel(ContinuityChapterSetDocument.name)
    private readonly sets: Model<ContinuityChapterSetDocument>,
  ) {}

  async readOwnedSource(input: {
    readonly ownerId: string;
    readonly grimorioId: string;
    readonly sourceFingerprint: string;
  }): Promise<ContinuityChapterRecord | null> {
    const document = await this.sets
      .findOne({
        ownerId: input.ownerId,
        grimorioId: input.grimorioId,
        'chapters.source.fingerprint': input.sourceFingerprint,
      })
      .exec();
    const chapter = document?.chapters.find(
      ({ source }) => source.fingerprint === input.sourceFingerprint,
    );
    return chapter === undefined || document === null
      ? null
      : this.mapChapter(document.ownerId, document.grimorioId, chapter);
  }

  async appendOwned(input: ContinuityChapterRecord): Promise<AppendContinuityChapterResult> {
    const existing = await this.readOwnedSource({
      ownerId: input.ownerId,
      grimorioId: input.grimorioId,
      sourceFingerprint: input.source.fingerprint,
    });
    if (existing !== null) return Object.freeze({ outcome: 'unchanged', chapter: existing });

    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        const updated = await this.sets
          .findOneAndUpdate(
            {
              ownerId: input.ownerId,
              grimorioId: input.grimorioId,
              chapters: {
                $not: { $elemMatch: { 'source.fingerprint': input.source.fingerprint } },
              },
            },
            {
              $setOnInsert: { ownerId: input.ownerId, grimorioId: input.grimorioId },
              $push: {
                chapters: {
                  $each: [this.toDocument(input)],
                  $sort: { 'source.through': 1, 'source.fingerprint': 1 },
                  $slice: -CONTINUITY_CHAPTER_RETENTION_LIMIT,
                },
              },
            },
            { upsert: true, returnDocument: 'after', runValidators: true },
          )
          .exec();
        const created = updated?.chapters.find(
          ({ source }) => source.fingerprint === input.source.fingerprint,
        );
        if (updated !== null && created !== undefined) {
          return Object.freeze({
            outcome: 'created',
            chapter: this.mapChapter(updated.ownerId, updated.grimorioId, created),
          });
        }
        if (updated !== null) return Object.freeze({ outcome: 'discarded_retention' });
      } catch (error: unknown) {
        if (!this.isDuplicateKeyError(error)) throw error;
      }

      const converged = await this.readOwnedSource({
        ownerId: input.ownerId,
        grimorioId: input.grimorioId,
        sourceFingerprint: input.source.fingerprint,
      });
      if (converged !== null) {
        return Object.freeze({ outcome: 'unchanged', chapter: converged });
      }
    }
    throw new Error('Continuity chapter append did not converge');
  }

  async listOwnedRecent(input: {
    readonly ownerId: string;
    readonly grimorioId: string;
    readonly asOf: Date;
    readonly limit: number;
  }): Promise<readonly ContinuityChapterRecord[]> {
    const document = await this.sets
      .findOne({ ownerId: input.ownerId, grimorioId: input.grimorioId })
      .exec();
    if (document === null) return Object.freeze([]);
    return Object.freeze(
      document.chapters
        .filter(
          ({ source, generatedAt }) => source.through <= input.asOf && generatedAt <= input.asOf,
        )
        .sort(compareNewestChapterFirst)
        .slice(0, input.limit)
        .map((chapter) => this.mapChapter(document.ownerId, document.grimorioId, chapter)),
    );
  }

  async deleteOwnedConversation(input: {
    readonly ownerId: string;
    readonly conversationId: string;
  }): Promise<void> {
    await this.sets
      .updateMany(
        { ownerId: input.ownerId, 'chapters.source.conversationId': input.conversationId },
        { $pull: { chapters: { 'source.conversationId': input.conversationId } } },
      )
      .exec();
    await this.sets.deleteMany({ ownerId: input.ownerId, chapters: { $size: 0 } }).exec();
  }

  private toDocument(
    input: ContinuityChapterRecord,
  ): ContinuityChapterSetDocument['chapters'][number] {
    return {
      content: input.content,
      source: { ...input.source },
      generation: { ...input.generation },
      generatedAt: input.generatedAt,
    };
  }

  private mapChapter(
    ownerId: string,
    grimorioId: string,
    chapter: ContinuityChapterSetDocument['chapters'][number],
  ): ContinuityChapterRecord {
    return Object.freeze({
      ownerId,
      grimorioId,
      content: chapter.content,
      source: Object.freeze({
        conversationId: chapter.source.conversationId,
        firstTurnId: chapter.source.firstTurnId,
        lastTurnId: chapter.source.lastTurnId,
        turnCount: chapter.source.turnCount,
        from: new Date(chapter.source.from),
        through: new Date(chapter.source.through),
        fingerprint: chapter.source.fingerprint,
      }),
      generation: Object.freeze({
        model: chapter.generation.model,
        instructionId: chapter.generation.instructionId,
        instructionVersion: chapter.generation.instructionVersion,
        instructionHash: chapter.generation.instructionHash,
      }),
      generatedAt: new Date(chapter.generatedAt),
    });
  }

  private isDuplicateKeyError(error: unknown): boolean {
    return typeof error === 'object' && error !== null && 'code' in error && error.code === 11000;
  }
}

function compareNewestChapterFirst(
  left: ContinuityChapterSetDocument['chapters'][number],
  right: ContinuityChapterSetDocument['chapters'][number],
): number {
  return (
    right.source.through.getTime() - left.source.through.getTime() ||
    right.source.fingerprint.localeCompare(left.source.fingerprint)
  );
}
