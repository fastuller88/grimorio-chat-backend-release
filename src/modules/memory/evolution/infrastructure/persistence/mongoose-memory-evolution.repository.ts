import { Injectable } from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import type { ClientSession, Connection, Model } from 'mongoose';
import type { MemoryEvolutionRepository } from '../../application/memory-evolution-repository.port';
import type {
  EvolutionMemoryCandidate,
  MemoryEvidenceRef,
  MemoryScope,
  RelatedMemoryCandidate,
} from '../../domain/memory-evolution';
import { MemoryEvolutionCandidateDocument } from './memory-evolution-candidate.schema';

@Injectable()
export class MongooseMemoryEvolutionRepository implements MemoryEvolutionRepository {
  constructor(
    @InjectModel(MemoryEvolutionCandidateDocument.name)
    private readonly candidates: Model<MemoryEvolutionCandidateDocument>,
    @InjectConnection()
    private readonly connection: Connection,
  ) {}
  async createCandidate(
    candidate: EvolutionMemoryCandidate,
  ): Promise<'created' | 'existing' | 'conflict'> {
    try {
      await this.candidates.create({
        _id: candidate.id,
        ...candidate,
        evidence: [...candidate.evidence],
        revision: candidate.version,
        deletedAt: null,
      });
      return 'created';
    } catch (error: unknown) {
      if (isDuplicateKeyError(error)) {
        const existing = await this.candidates
          .findOne({
            ownerId: candidate.ownerId,
            grimorioId: candidate.grimorioId,
            idempotencyKey: candidate.idempotencyKey,
            sourceMessageId: candidate.sourceMessageId,
            promptVersion: candidate.promptVersion,
          })
          .select('_id')
          .lean()
          .exec();
        return existing === null ? 'conflict' : 'existing';
      }
      throw error;
    }
  }
  async findOwnedCandidate(
    id: string,
    scope: MemoryScope,
  ): Promise<EvolutionMemoryCandidate | null> {
    const document = await this.candidates
      .findOne({ _id: id, ownerId: scope.ownerId, grimorioId: scope.grimorioId, deletedAt: null })
      .lean()
      .exec();
    if (document === null || document.claim === undefined || document.subject === undefined)
      return null;
    return {
      id: document._id,
      ownerId: document.ownerId,
      grimorioId: document.grimorioId,
      idempotencyKey: document.idempotencyKey,
      sourceMessageId: document.sourceMessageId,
      promptVersion: document.promptVersion,
      kind: document.kind,
      status: document.status,
      claim: document.claim,
      subject: document.subject,
      evidence: document.evidence as MemoryEvidenceRef[],
      explicitness: document.explicitness,
      temporalScope: document.temporalScope,
      sensitivity: document.sensitivity,
      validFrom: document.validFrom,
      ...(document.expiresAt === undefined ? {} : { expiresAt: document.expiresAt }),
      ...(document.supersedesMemoryId === undefined
        ? {}
        : { supersedesMemoryId: document.supersedesMemoryId }),
      ...(document.supersededByMemoryId === undefined
        ? {}
        : { supersededByMemoryId: document.supersededByMemoryId }),
      version: document.revision,
      createdAt: document.createdAt,
      updatedAt: document.updatedAt,
      ...(document.livingMemory === undefined ? {} : { livingMemory: document.livingMemory }),
    };
  }
  async activateOwnedCandidate(
    id: string,
    scope: MemoryScope,
    activatedAt: Date,
  ): Promise<EvolutionMemoryCandidate | null> {
    await this.candidates
      .findOneAndUpdate(
        {
          _id: id,
          ownerId: scope.ownerId,
          grimorioId: scope.grimorioId,
          status: 'candidate',
          deletedAt: null,
          'livingMemory.activationEligible': { $ne: false },
          $and: [
            {
              $or: [
                { sensitivity: 'normal' },
                {
                  sensitivity: { $in: ['sensitive', 'highly_sensitive'] },
                  livingMemory: { $exists: true },
                },
              ],
            },
            {
              $or: [{ expiresAt: { $exists: false } }, { expiresAt: { $gt: activatedAt } }],
            },
          ],
        },
        { $set: { status: 'active', updatedAt: activatedAt }, $inc: { revision: 1 } },
      )
      .exec();
    return this.findOwnedCandidate(id, scope);
  }
  async deleteOwnedCandidate(
    id: string,
    scope: MemoryScope,
    deletedAt: Date,
  ): Promise<'deleted' | 'existing' | 'not_found'> {
    const result = await this.candidates
      .updateOne(
        { _id: id, ownerId: scope.ownerId, grimorioId: scope.grimorioId, deletedAt: null },
        {
          $set: { status: 'deleted', deletedAt, updatedAt: deletedAt },
          $unset: { claim: 1, subject: 1, evidence: 1, livingMemory: 1 },
          $inc: { revision: 1 },
        },
      )
      .exec();
    if (result.modifiedCount === 1) return 'deleted';
    const existing = await this.candidates
      .findOne({ _id: id, ownerId: scope.ownerId, grimorioId: scope.grimorioId })
      .select('deletedAt')
      .lean()
      .exec();
    return existing?.deletedAt instanceof Date ? 'existing' : 'not_found';
  }

  async applyCorrectionAtomically(
    targetMemoryId: string,
    expectedRevision: number,
    replacement: EvolutionMemoryCandidate,
    updatedAt: Date,
  ): Promise<'corrected' | 'already_applied' | 'conflict' | 'not_found'> {
    const session = await this.connection.startSession();
    let outcome: 'corrected' | 'already_applied' | 'conflict' | 'not_found' = 'not_found';
    try {
      await session.withTransaction(async () => {
        const existingReplacement = await this.candidates
          .findOne({
            ownerId: replacement.ownerId,
            grimorioId: replacement.grimorioId,
            idempotencyKey: replacement.idempotencyKey,
          })
          .session(session)
          .lean()
          .exec();
        if (
          existingReplacement !== null &&
          existingReplacement.supersedesMemoryId === targetMemoryId
        ) {
          outcome = 'already_applied';
          return;
        }
        const target = await this.candidates
          .findOne({
            _id: targetMemoryId,
            ownerId: replacement.ownerId,
            grimorioId: replacement.grimorioId,
          })
          .session(session)
          .lean()
          .exec();
        if (target === null) {
          outcome = 'not_found';
          return;
        }
        if (
          target.revision !== expectedRevision ||
          (target.status !== 'candidate' && target.status !== 'active') ||
          target.deletedAt !== null ||
          (target.expiresAt instanceof Date && target.expiresAt <= updatedAt)
        ) {
          outcome = 'conflict';
          return;
        }
        await this.candidates.create(
          [
            {
              _id: replacement.id,
              ...replacement,
              status: 'candidate',
              evidence: [...replacement.evidence],
              revision: replacement.version,
              deletedAt: null,
            },
          ],
          { session },
        );
        const update = await this.candidates
          .updateOne(
            {
              _id: targetMemoryId,
              ownerId: replacement.ownerId,
              grimorioId: replacement.grimorioId,
              revision: expectedRevision,
              status: { $in: ['candidate', 'active'] },
              deletedAt: null,
              $or: [{ expiresAt: { $exists: false } }, { expiresAt: { $gt: updatedAt } }],
            },
            {
              $set: {
                status: 'superseded',
                supersededByMemoryId: replacement.id,
                updatedAt,
              },
              $inc: { revision: 1 },
            },
            { session },
          )
          .exec();
        if (update.modifiedCount !== 1) throw new MemoryEvolutionTransactionConflictError();
        await this.afterCorrectionWrites(session);
        outcome = 'corrected';
      });
      return outcome;
    } catch (error: unknown) {
      if (error instanceof MemoryEvolutionTransactionConflictError) return 'conflict';
      if (isDuplicateKeyError(error)) {
        const existing = await this.candidates
          .findOne({
            ownerId: replacement.ownerId,
            grimorioId: replacement.grimorioId,
            idempotencyKey: replacement.idempotencyKey,
            supersedesMemoryId: targetMemoryId,
          })
          .lean()
          .exec();
        return existing === null ? 'conflict' : 'already_applied';
      }
      throw error;
    } finally {
      await session.endSession();
    }
  }

  async applyExactForgetAtomically(
    targetMemoryId: string,
    scope: MemoryScope,
    deletedAt: Date,
  ): Promise<'forgotten' | 'already_applied' | 'not_found'> {
    const session = await this.connection.startSession();
    let outcome: 'forgotten' | 'already_applied' | 'not_found' = 'not_found';
    try {
      await session.withTransaction(async () => {
        const target = await this.candidates
          .findOne({ _id: targetMemoryId, ownerId: scope.ownerId, grimorioId: scope.grimorioId })
          .session(session)
          .lean()
          .exec();
        if (target === null) return;
        if (target.status === 'deleted' && target.deletedAt instanceof Date) {
          outcome = 'already_applied';
          return;
        }
        if (
          (target.status !== 'candidate' && target.status !== 'active') ||
          target.deletedAt !== null ||
          (target.expiresAt instanceof Date && target.expiresAt <= deletedAt)
        )
          return;
        const result = await this.candidates
          .updateOne(
            {
              _id: targetMemoryId,
              ownerId: scope.ownerId,
              grimorioId: scope.grimorioId,
              revision: target.revision,
              status: { $in: ['candidate', 'active'] },
              deletedAt: null,
            },
            {
              $set: { status: 'deleted', deletedAt, updatedAt: deletedAt },
              $unset: { claim: 1, subject: 1, evidence: 1, livingMemory: 1 },
              $inc: { revision: 1 },
            },
            { session },
          )
          .exec();
        if (result.modifiedCount === 1) outcome = 'forgotten';
      });
      return outcome;
    } finally {
      await session.endSession();
    }
  }

  protected afterCorrectionWrites(session: ClientSession): Promise<void> {
    void session;
    return Promise.resolve();
  }
  async listEligibleRelatedCandidates(
    scope: MemoryScope,
    now: Date,
    limit: number,
    evidenceConversationId?: string,
  ): Promise<{
    readonly items: readonly RelatedMemoryCandidate[];
    readonly poolTruncated: boolean;
  }> {
    const documents = await this.candidates
      .find({
        ownerId: scope.ownerId,
        grimorioId: scope.grimorioId,
        status: { $in: ['candidate', 'active'] },
        deletedAt: null,
        ...(evidenceConversationId === undefined
          ? {}
          : { 'evidence.conversationId': evidenceConversationId }),
        $or: [{ expiresAt: { $exists: false } }, { expiresAt: { $gt: now } }],
      })
      .sort({ updatedAt: -1, _id: 1 })
      .limit(limit + 1)
      .lean()
      .exec();
    const poolTruncated = documents.length > limit;
    const items = documents.slice(0, limit).flatMap((document) => {
      if (
        document.claim === undefined ||
        (document.status !== 'candidate' && document.status !== 'active')
      )
        return [];
      const evidence = document.evidence as MemoryEvidenceRef[];
      const validEvidence = evidence.filter(
        (item) =>
          typeof item.conversationId === 'string' &&
          item.conversationId.trim() !== '' &&
          typeof item.observedAt === 'string' &&
          !Number.isNaN(Date.parse(item.observedAt)),
      );
      const observed = validEvidence.map(({ observedAt }) => observedAt).sort();
      const firstObservedAt = observed[0];
      const lastObservedAt = observed.at(-1);
      return [
        {
          id: document._id,
          ownerId: document.ownerId,
          grimorioId: document.grimorioId,
          kind: document.kind,
          status: document.status,
          claim: document.claim,
          temporalScope: document.temporalScope,
          evidenceMessageIds: validEvidence.map(({ messageId }) => messageId),
          ...(firstObservedAt === undefined ? {} : { firstObservedAt }),
          ...(lastObservedAt === undefined ? {} : { lastObservedAt }),
          independentOccurrenceCount: new Set(
            validEvidence.map(({ conversationId }) => conversationId),
          ).size,
        },
      ];
    });
    return { items, poolTruncated };
  }

  async listOwnedActiveForContext(input: {
    readonly scope: MemoryScope;
    readonly asOf: Date;
    readonly currentSourceMessageId: string;
    readonly limit: number;
  }): Promise<readonly EvolutionMemoryCandidate[]> {
    const documents = await this.candidates
      .find({
        ownerId: input.scope.ownerId,
        grimorioId: input.scope.grimorioId,
        status: 'active',
        deletedAt: null,
        createdAt: { $lte: input.asOf },
        updatedAt: { $lte: input.asOf },
        sourceMessageId: { $ne: input.currentSourceMessageId },
        'evidence.messageId': { $ne: input.currentSourceMessageId },
        $or: [{ expiresAt: { $exists: false } }, { expiresAt: { $gt: input.asOf } }],
      })
      .sort({ updatedAt: -1, _id: 1 })
      .limit(input.limit)
      .select('_id')
      .lean()
      .exec();
    const candidates = await Promise.all(
      documents.map((document) => this.findOwnedCandidate(document._id, input.scope)),
    );
    return candidates.filter(
      (candidate): candidate is EvolutionMemoryCandidate =>
        candidate !== null && candidate.status === 'active',
    );
  }
}

class MemoryEvolutionTransactionConflictError extends Error {}

function isDuplicateKeyError(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === 11000;
}
