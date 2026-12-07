import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';

import type {
  AssistantResponseRepository,
  CreateAssistantResponseResult,
} from '../../application/ports/assistant-response-repository';
import type {
  AssistantResponse,
  AssistantResponseFailureDiagnosticCode,
  AssistantResponseKnowledgeProvenance,
  AssistantResponseContextProvenance,
  AssistantResponsePendingContextEvent,
  AssistantResponsePendingContextEventFailureCode,
  AssistantResponseUsage,
} from '../../domain/assistant-response';
import {
  AssistantResponseDocument,
  type AssistantResponseUsageDocument,
} from './assistant-response.schema';
import { WebReadinessIndexGuard } from '../system/web-readiness-index.guard';

@Injectable()
export class MongooseAssistantResponseRepository implements AssistantResponseRepository {
  constructor(
    @InjectModel(AssistantResponseDocument.name)
    private readonly responses: Model<AssistantResponseDocument>,
    private readonly webReadinessIndexes: WebReadinessIndexGuard,
  ) {}

  async create(response: AssistantResponse): Promise<CreateAssistantResponseResult> {
    await this.webReadinessIndexes.ensureReady();
    try {
      const document = await this.responses.create(this.toDocument(response));
      return { outcome: 'created', response: this.map(document) };
    } catch (error: unknown) {
      if (!this.isDuplicateKeyError(error)) {
        throw error;
      }
      const existing = await this.responses
        .findOne({ ownerId: response.ownerId, clientResponseId: response.clientResponseId })
        .exec();
      if (existing === null) {
        const active = await this.findActiveOwnedByConversation(
          response.conversationId,
          response.ownerId,
        );
        if (active !== null) {
          return { outcome: 'active_conflict' };
        }
        throw error;
      }
      if (
        existing.conversationId !== response.conversationId ||
        existing.sourceMessageId !== response.sourceMessageId ||
        !this.sameInferenceSelection(existing.inferenceSelection, response.inferenceSelection)
      ) {
        return { outcome: 'conflict' };
      }
      return { outcome: 'existing', response: this.map(existing) };
    }
  }

  async findOwnedById(responseId: string, ownerId: string): Promise<AssistantResponse | null> {
    const document = await this.responses.findOne({ _id: responseId, ownerId }).exec();
    return document === null ? null : this.map(document);
  }

  async findActiveOwnedByConversation(
    conversationId: string,
    ownerId: string,
  ): Promise<AssistantResponse | null> {
    const document = await this.responses
      .findOne({ conversationId, ownerId, status: { $in: ['pending', 'in_progress'] } })
      .sort({ createdAt: 1, _id: 1 })
      .exec();
    return document === null ? null : this.map(document);
  }

  async listCompletedOwnedByConversation(
    conversationId: string,
    ownerId: string,
    sourceMessageIds: string[],
    asOf?: Date,
  ): Promise<AssistantResponse[]> {
    if (sourceMessageIds.length === 0) {
      return [];
    }
    const documents = await this.responses
      .find({
        conversationId,
        ownerId,
        status: 'completed',
        sourceMessageId: { $in: sourceMessageIds },
        ...(asOf === undefined ? {} : { finishedAt: { $lte: asOf } }),
      })
      .sort({ finishedAt: 1, _id: 1 })
      .exec();
    return documents.map((document) => this.map(document));
  }

  async claimPending(
    responseId: string,
    ownerId: string,
    startedAt: Date,
    knowledgeProvenance: AssistantResponseKnowledgeProvenance | null,
    contextProvenance: AssistantResponseContextProvenance | null = null,
    pendingContextEvents: readonly AssistantResponsePendingContextEvent[] = [],
  ): Promise<AssistantResponse | null> {
    const document = await this.responses
      .findOneAndUpdate(
        { _id: responseId, ownerId, status: 'pending', sequence: 0 },
        {
          $set: {
            status: 'in_progress',
            startedAt,
            knowledgeProvenance,
            contextProvenance,
            pendingContextEvents,
          },
          $inc: { sequence: 1 },
        },
        { returnDocument: 'after' },
      )
      .exec();
    return document === null ? null : this.map(document);
  }

  async appendDelta(
    responseId: string,
    ownerId: string,
    expectedSequence: number,
    delta: string,
  ): Promise<AssistantResponse | null> {
    const document = await this.responses
      .findOneAndUpdate(
        { _id: responseId, ownerId, status: 'in_progress', sequence: expectedSequence },
        [
          {
            $set: {
              content: { $concat: ['$content', delta] },
              sequence: { $add: ['$sequence', 1] },
            },
          },
        ],
        { returnDocument: 'after', updatePipeline: true },
      )
      .exec();
    return document === null ? null : this.map(document);
  }

  async complete(
    responseId: string,
    ownerId: string,
    expectedSequence: number,
    finishedAt: Date,
    usage: AssistantResponseUsage,
  ): Promise<AssistantResponse | null> {
    return this.finish(responseId, ownerId, expectedSequence, finishedAt, 'completed', null, usage);
  }

  async fail(
    responseId: string,
    ownerId: string,
    expectedSequence: number,
    finishedAt: Date,
    diagnosticCode: AssistantResponseFailureDiagnosticCode,
  ): Promise<AssistantResponse | null> {
    return this.finish(
      responseId,
      ownerId,
      expectedSequence,
      finishedAt,
      'failed',
      'generation_failed',
      null,
      diagnosticCode,
    );
  }

  async cancel(
    responseId: string,
    ownerId: string,
    finishedAt: Date,
  ): Promise<AssistantResponse | null> {
    const cancelled = await this.responses
      .findOneAndUpdate(
        { _id: responseId, ownerId, status: { $in: ['pending', 'in_progress'] } },
        {
          $set: {
            status: 'cancelled',
            finishedAt,
            failureCode: null,
            failureDiagnosticCode: null,
          },
          $unset: { holdsActiveLease: '' },
          $inc: { sequence: 1 },
        },
        { returnDocument: 'after' },
      )
      .exec();
    if (cancelled !== null) {
      return this.map(cancelled);
    }
    return this.findOwnedById(responseId, ownerId);
  }

  async recordPendingContextEventAttempt(
    responseId: string,
    ownerId: string,
    eventId: string,
  ): Promise<AssistantResponse | null> {
    const document = await this.responses
      .findOneAndUpdate(
        {
          _id: responseId,
          ownerId,
          status: 'completed',
          pendingContextEvents: { $elemMatch: { eventId, status: 'pending' } },
        },
        { $inc: { 'pendingContextEvents.$.attempts': 1 } },
        { returnDocument: 'after' },
      )
      .exec();
    return document === null ? null : this.map(document);
  }

  async markPendingContextEventApplied(
    responseId: string,
    ownerId: string,
    eventId: string,
    appliedAt: Date,
  ): Promise<AssistantResponse | null> {
    const document = await this.responses
      .findOneAndUpdate(
        {
          _id: responseId,
          ownerId,
          status: 'completed',
          pendingContextEvents: { $elemMatch: { eventId, status: 'pending' } },
        },
        {
          $set: {
            'pendingContextEvents.$.status': 'applied',
            'pendingContextEvents.$.appliedAt': appliedAt,
            'pendingContextEvents.$.failureCode': null,
            'pendingContextEvents.$.payload': {},
          },
        },
        { returnDocument: 'after' },
      )
      .exec();
    return document === null ? null : this.map(document);
  }

  async markPendingContextEventFailed(
    responseId: string,
    ownerId: string,
    eventId: string,
    failureCode: AssistantResponsePendingContextEventFailureCode,
  ): Promise<AssistantResponse | null> {
    const document = await this.responses
      .findOneAndUpdate(
        {
          _id: responseId,
          ownerId,
          status: 'completed',
          pendingContextEvents: { $elemMatch: { eventId, status: 'pending' } },
        },
        {
          $set: {
            'pendingContextEvents.$.status': 'failed',
            'pendingContextEvents.$.failureCode': failureCode,
            'pendingContextEvents.$.appliedAt': null,
            'pendingContextEvents.$.payload': {},
          },
        },
        { returnDocument: 'after' },
      )
      .exec();
    return document === null ? null : this.map(document);
  }

  private async finish(
    responseId: string,
    ownerId: string,
    expectedSequence: number,
    finishedAt: Date,
    status: 'completed' | 'failed',
    failureCode: 'generation_failed' | null,
    usage: AssistantResponseUsage | null,
    failureDiagnosticCode: AssistantResponseFailureDiagnosticCode | null = null,
  ): Promise<AssistantResponse | null> {
    const document = await this.responses
      .findOneAndUpdate(
        { _id: responseId, ownerId, status: 'in_progress', sequence: expectedSequence },
        {
          $set: { status, finishedAt, failureCode, failureDiagnosticCode, usage },
          $unset: { holdsActiveLease: '' },
          $inc: { sequence: 1 },
        },
        { returnDocument: 'after' },
      )
      .exec();
    return document === null ? null : this.map(document);
  }

  private toDocument(response: AssistantResponse): AssistantResponseDocument {
    return {
      _id: response.id,
      ownerId: response.ownerId,
      conversationId: response.conversationId,
      clientResponseId: response.clientResponseId,
      sourceMessageId: response.sourceMessageId,
      holdsActiveLease: isActive(response.status),
      status: response.status,
      content: response.content,
      sequence: response.sequence,
      failureCode: response.failureCode,
      failureDiagnosticCode: response.failureDiagnosticCode,
      usage: response.usage,
      knowledgeProvenance: response.knowledgeProvenance,
      contextProvenance:
        response.contextProvenance === null
          ? null
          : {
              ...response.contextProvenance,
              ...(response.contextProvenance.continuityPortrait === undefined
                ? {}
                : {
                    continuityPortrait: {
                      sourceFingerprints: [
                        ...response.contextProvenance.continuityPortrait.sourceFingerprints,
                      ],
                    },
                  }),
              sourceTurns: response.contextProvenance.sourceTurns.map((turn) => ({ ...turn })),
              memories: response.contextProvenance.memories.map((memory) => ({ ...memory })),
              documents: response.contextProvenance.documents.map((document) => ({ ...document })),
              pendingEvents: response.contextProvenance.pendingEvents.map((event) => ({
                ...event,
              })),
              generationGate: {
                ...response.contextProvenance.generationGate,
                reasons: [...response.contextProvenance.generationGate.reasons],
              },
            },
      pendingContextEvents: response.pendingContextEvents.map((event) => ({
        ...event,
        payload: { ...event.payload },
      })),
      inferenceSelection: response.inferenceSelection ?? null,
      createdAt: response.createdAt,
      startedAt: response.startedAt,
      finishedAt: response.finishedAt,
    };
  }

  private map(document: AssistantResponseDocument): AssistantResponse {
    return {
      id: document._id,
      ownerId: document.ownerId,
      conversationId: document.conversationId,
      clientResponseId: document.clientResponseId,
      sourceMessageId: document.sourceMessageId,
      status: document.status,
      content: document.content,
      sequence: document.sequence,
      failureCode: document.failureCode,
      failureDiagnosticCode: document.failureDiagnosticCode ?? null,
      usage: this.mapUsage(document.usage),
      knowledgeProvenance:
        document.knowledgeProvenance === null || document.knowledgeProvenance === undefined
          ? null
          : {
              releaseId: document.knowledgeProvenance.releaseId,
              chunks: document.knowledgeProvenance.chunks.map((chunk) => ({
                documentVersionId: chunk.documentVersionId,
                chunkId: chunk.chunkId,
              })),
            },
      contextProvenance:
        document.contextProvenance === null || document.contextProvenance === undefined
          ? null
          : {
              candidateId: document.contextProvenance.candidateId,
              policy: {
                id: document.contextProvenance.policy.id,
                version: document.contextProvenance.policy.version,
                contentHash: document.contextProvenance.policy.contentHash,
              },
              asOf: document.contextProvenance.asOf,
              route: document.contextProvenance.route,
              planHash: document.contextProvenance.planHash,
              selector: {
                called: document.contextProvenance.selector.called,
                model: document.contextProvenance.selector.model,
                fallback: document.contextProvenance.selector.fallback,
              },
              ...(document.contextProvenance.continuityPortrait === undefined
                ? {}
                : {
                    continuityPortrait: {
                      sourceFingerprints: Object.freeze([
                        ...document.contextProvenance.continuityPortrait.sourceFingerprints,
                      ]),
                    },
                  }),
              sourceTurns: document.contextProvenance.sourceTurns.map((turn) => ({
                turnId: turn.turnId,
                purpose: turn.purpose,
              })),
              memories: document.contextProvenance.memories.map((memory) => ({
                memoryId: memory.memoryId,
                version: memory.version,
              })),
              documents: document.contextProvenance.documents.map((contextDocument) => ({
                releaseId: contextDocument.releaseId,
                documentVersionId: contextDocument.documentVersionId,
                chunkId: contextDocument.chunkId,
                contentHash: contextDocument.contentHash,
              })),
              pendingEvents: document.contextProvenance.pendingEvents.map((event) => ({
                eventId: event.eventId,
                type: event.type,
              })),
              generationGate: {
                status: document.contextProvenance.generationGate.status,
                reasons: [...document.contextProvenance.generationGate.reasons],
              },
            },
      pendingContextEvents: (document.pendingContextEvents ?? []).map((event) => ({
        eventId: event.eventId,
        type: event.type,
        targetMemoryId: event.targetMemoryId,
        payload: Object.freeze({ ...event.payload }),
        status: event.status,
        attempts: event.attempts,
        appliedAt: event.appliedAt ?? null,
        failureCode: event.failureCode ?? null,
      })),
      ...(document.inferenceSelection === null || document.inferenceSelection === undefined
        ? {}
        : {
            inferenceSelection: {
              mode: document.inferenceSelection.mode,
              model: document.inferenceSelection.model,
              ...(document.inferenceSelection.runtimeId === undefined ||
              document.inferenceSelection.runtimeId === null
                ? {}
                : { runtimeId: document.inferenceSelection.runtimeId }),
              ...(document.inferenceSelection.contextPolicy === undefined ||
              document.inferenceSelection.contextPolicy === null
                ? {}
                : { contextPolicy: document.inferenceSelection.contextPolicy }),
            },
          }),
      createdAt: document.createdAt,
      startedAt: document.startedAt,
      finishedAt: document.finishedAt,
    };
  }

  private mapUsage(usage: AssistantResponseUsageDocument | null): AssistantResponseUsage | null {
    if (usage === null || usage === undefined) {
      return null;
    }
    return {
      model: usage.model,
      ...(usage.inputTokenCount === undefined ? {} : { inputTokenCount: usage.inputTokenCount }),
      ...(usage.outputTokenCount === undefined ? {} : { outputTokenCount: usage.outputTokenCount }),
      ...(usage.totalTokenCount === undefined ? {} : { totalTokenCount: usage.totalTokenCount }),
    };
  }

  private isDuplicateKeyError(error: unknown): boolean {
    return typeof error === 'object' && error !== null && 'code' in error && error.code === 11000;
  }

  private sameInferenceSelection(
    stored: AssistantResponseDocument['inferenceSelection'],
    requested: AssistantResponse['inferenceSelection'],
  ): boolean {
    if (stored === null || stored === undefined) {
      return requested === undefined;
    }
    return (
      requested !== undefined &&
      stored.mode === requested.mode &&
      stored.model === requested.model &&
      (stored.runtimeId ?? undefined) === requested.runtimeId &&
      (stored.contextPolicy ?? undefined) === requested.contextPolicy
    );
  }
}

function isActive(status: AssistantResponse['status']): boolean {
  return status === 'pending' || status === 'in_progress';
}
