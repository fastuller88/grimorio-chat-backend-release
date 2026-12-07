import type {
  LanguageModelCompletionMetadata,
  LanguageModelRequest,
  LanguageModelPort,
} from '../../inference/application/language-model.port';
import { LanguageModelError } from '../../inference/application/language-model.port';
import type { ModelRequestPreparer } from '../../inference/application/model-request-preparer';
import { ConfiguredModelRequestPreparer } from '../../inference/application/model-request-preparer';
import type { GrimorioRetrievalPort } from '../../grimorio/application/ports/grimorio-retrieval.port';
import {
  MAX_ASSISTANT_RESPONSE_LENGTH,
  type AssistantResponse,
} from '../domain/assistant-response';
import {
  AssistantResponseNotFoundError,
  AssistantResponseStreamActiveError,
} from './conversation.errors';
import type { AssistantResponseRepository } from './ports/assistant-response-repository';
import type { Clock } from './ports/clock';
import type { ConversationRepository } from './ports/conversation-repository';
import type { OwnedConversationHistoryReader } from './owned-conversation-history-reader';
import type { ImageAttachmentRepository } from './ports/image-attachment-repository';
import type { ResolvedInputImage } from '../../inference/application/language-model.port';
import type { UserMessage } from '../domain/user-message';
import type { PreparedCurrentUserImage } from '../../inference/application/prepared-model-request';
import {
  NoopActiveConversationMemoryReader,
  type ActiveConversationMemoryReader,
} from './active-conversation-memory-reader.port';
import type { OstarContextPlan } from '../../inference/application/ostar/ostar-context-contracts';
import type { AssistantResponseContextProvenance } from '../domain/assistant-response';
import type { AssistantResponsePendingContextEvent } from '../domain/assistant-response';
import {
  NoopAssistantResponseContextEventRecovery,
  type AssistantResponseContextEventRecovery,
} from './assistant-response-context-event-recovery.port';
import {
  NoopAssistantResponseContinuityRefresher,
  type AssistantResponseContinuityRefresher,
} from './assistant-response-continuity-refresher.port';
import type { OrganicLineageGuidance } from '../../inference/application/lineage/prepare-organic-lineage-guidance';
import {
  NoopAssistantResponseCompletionObserver,
  type AssistantResponseCompletionObserver,
} from './assistant-response-completion-observer.port';

interface ResponseEventBase {
  responseId: string;
  sequence: number;
  occurredAt: string;
}

export type AssistantResponseEvent =
  | ({ type: 'response.started' } & ResponseEventBase)
  | ({ type: 'response.delta'; delta: string } & ResponseEventBase)
  | ({ type: 'response.completed'; content: string } & ResponseEventBase)
  | ({ type: 'response.failed'; failureCode: 'generation_failed' } & ResponseEventBase)
  | ({ type: 'response.cancelled' } & ResponseEventBase);

export interface AssistantResponseStreamSession {
  response: AssistantResponse;
  preparedRequest: LanguageModelRequest | null;
  organicLineageGuidance?: OrganicLineageGuidance;
  resolvedInputImages: readonly ResolvedInputImage[];
}

export interface OstarAssistantResponseContextPreparer {
  execute(input: {
    readonly ownerId: string;
    readonly conversationId: string;
    readonly sourceMessageId: string;
    readonly requireLiveSelector?: boolean;
    readonly useCanonicalLibrary?: boolean;
    readonly useSabioOrganism?: boolean;
  }): Promise<{
    readonly plan: OstarContextPlan;
    readonly provenance: AssistantResponseContextProvenance;
    readonly pendingContextEvents: readonly AssistantResponsePendingContextEvent[];
    readonly organicLineageGuidance: OrganicLineageGuidance;
  }>;
}

export class StreamAssistantResponseUseCase {
  constructor(
    private readonly conversations: ConversationRepository,
    private readonly responses: AssistantResponseRepository,
    private readonly languageModel: LanguageModelPort,
    private readonly grimorio: GrimorioRetrievalPort,
    private readonly clock: Clock,
    private readonly history: OwnedConversationHistoryReader,
    private readonly requestPreparer: ModelRequestPreparer = new ConfiguredModelRequestPreparer(
      'conversation-context-v1',
    ),
    private readonly memories: ActiveConversationMemoryReader = new NoopActiveConversationMemoryReader(),
    private readonly ostarContext: OstarAssistantResponseContextPreparer | null = null,
    private readonly contextEvents: AssistantResponseContextEventRecovery = new NoopAssistantResponseContextEventRecovery(),
    private readonly continuity: AssistantResponseContinuityRefresher = new NoopAssistantResponseContinuityRefresher(),
    private readonly attachments?: ImageAttachmentRepository,
    private readonly completionObserver: AssistantResponseCompletionObserver = new NoopAssistantResponseCompletionObserver(),
  ) {}

  async prepare(responseId: string, ownerId: string): Promise<AssistantResponseStreamSession> {
    const response = await this.responses.findOwnedById(responseId, ownerId);
    if (response === null) {
      throw new AssistantResponseNotFoundError();
    }
    if (this.isTerminal(response)) {
      return {
        response: await this.recoverContextEvents(response),
        preparedRequest: null,
        resolvedInputImages: [],
      };
    }
    if (response.status === 'in_progress') {
      throw new AssistantResponseStreamActiveError();
    }
    const sourceMessage = await this.conversations.findOwnedUserMessageById(
      response.sourceMessageId,
      response.conversationId,
      ownerId,
    );
    if (sourceMessage === null) {
      throw new Error('Assistant response source message is unavailable');
    }
    const resolvedImage = await this.resolveImage(sourceMessage, ownerId);
    if (
      response.inferenceSelection?.contextPolicy === 'sabio-ostar-context-v1' ||
      response.inferenceSelection?.contextPolicy === 'sabio-canonical-library-v1' ||
      response.inferenceSelection?.contextPolicy === 'sabio-organism-v1'
    ) {
      if (this.ostarContext === null) {
        throw new Error('O* assistant context preparation is unavailable');
      }
      const prepared = await this.ostarContext.execute({
        ownerId,
        conversationId: response.conversationId,
        sourceMessageId: sourceMessage.id,
        requireLiveSelector:
          response.inferenceSelection.mode === 'openai' &&
          response.inferenceSelection.contextPolicy !== 'sabio-organism-v1',
        ...(response.inferenceSelection.contextPolicy === 'sabio-canonical-library-v1'
          ? { useCanonicalLibrary: true }
          : response.inferenceSelection.contextPolicy === 'sabio-organism-v1'
            ? { useSabioOrganism: true }
            : {}),
      });
      const claimed = await this.responses.claimPending(
        responseId,
        ownerId,
        this.clock.now(),
        null,
        prepared.provenance,
        prepared.pendingContextEvents,
      );
      if (claimed === null) throw new AssistantResponseStreamActiveError();
      return {
        response: claimed,
        preparedRequest: prepared.plan,
        organicLineageGuidance: prepared.organicLineageGuidance,
        resolvedInputImages: resolvedImage === undefined ? [] : [resolvedImage.resolved],
      };
    }
    const knowledge =
      sourceMessage.content.length === 0
        ? { releaseId: null, releaseVersion: null, chunks: [] }
        : await this.grimorio.retrieve({
            query: sourceMessage.content,
            limit: 5,
            tokenBudget: 2_000,
          });
    const provenance =
      knowledge.releaseId === null
        ? null
        : {
            releaseId: knowledge.releaseId,
            chunks: knowledge.chunks.map((chunk) => ({
              documentVersionId: chunk.documentVersionId,
              chunkId: chunk.chunkId,
            })),
          };
    const claimed = await this.responses.claimPending(
      responseId,
      ownerId,
      this.clock.now(),
      provenance,
    );
    if (claimed === null) {
      throw new AssistantResponseStreamActiveError();
    }
    const history = (
      (await this.history.readOwnedConversationHistory(response.conversationId, ownerId)) ?? []
    )
      .filter((turn) => turn.sourceMessageId !== sourceMessage.id)
      .filter((turn) => turn.content.trim().length > 0)
      .slice(-20);
    const requestPreparer =
      response.inferenceSelection?.contextPolicy === undefined
        ? this.requestPreparer
        : new ConfiguredModelRequestPreparer(response.inferenceSelection.contextPolicy);
    const memories = await this.memories.readRelevant({
      ownerId,
      conversationId: response.conversationId,
      currentMessageId: sourceMessage.id,
      currentMessage: sourceMessage.content,
    });
    return {
      response: claimed,
      preparedRequest: requestPreparer.prepare({
        ownerId,
        currentUserMessage: sourceMessage.content,
        currentSourceMessageId: sourceMessage.id,
        currentUserMessageCreatedAt: sourceMessage.createdAt,
        ...(resolvedImage === undefined ? {} : { currentUserImage: resolvedImage.descriptor }),
        history,
        ...(memories.length === 0
          ? {}
          : {
              memories: memories.map((memory) => ({
                ...memory,
                status: 'confirmed' as const,
                confidence: 0.9,
                materiallyRelevant: true,
              })),
            }),
        ...(knowledge.chunks.length === 0
          ? {}
          : {
              grimorio: {
                releaseVersion: requireKnowledgeReleaseVersion(knowledge.releaseVersion),
                chunks: knowledge.chunks,
              },
            }),
      }),
      resolvedInputImages: resolvedImage === undefined ? [] : [resolvedImage.resolved],
    };
  }

  async *stream(
    session: AssistantResponseStreamSession,
    signal: AbortSignal,
  ): AsyncIterable<AssistantResponseEvent> {
    let response = session.response;
    if (this.isTerminal(response)) {
      yield this.terminalEvent(response);
      return;
    }
    if (session.preparedRequest === null) {
      throw new Error('A claimed response requires a prepared model request');
    }

    let reachedTerminal = false;
    let completionMetadata: LanguageModelCompletionMetadata | null = null;
    try {
      yield {
        type: 'response.started',
        responseId: response.id,
        sequence: response.sequence,
        occurredAt: (response.startedAt ?? this.clock.now()).toISOString(),
      };
      for await (const modelEvent of this.languageModel.streamResponse({
        sourceMessageId: response.sourceMessageId,
        request: session.preparedRequest,
        ...(session.organicLineageGuidance === undefined
          ? {}
          : { organicLineageGuidance: session.organicLineageGuidance }),
        ...(response.inferenceSelection === undefined
          ? {}
          : { selection: response.inferenceSelection }),
        signal,
        ...(session.resolvedInputImages.length === 0
          ? {}
          : { resolvedInputImages: session.resolvedInputImages }),
      })) {
        if (modelEvent.type === 'completed') {
          if (completionMetadata !== null) {
            throw new Error('Language model emitted duplicate completion metadata');
          }
          completionMetadata = modelEvent.metadata;
          continue;
        }
        const delta = modelEvent.delta;
        if (response.content.length + delta.length > MAX_ASSISTANT_RESPONSE_LENGTH) {
          throw new Error('Assistant response exceeded its maximum length');
        }
        const updated = await this.responses.appendDelta(
          response.id,
          response.ownerId,
          response.sequence,
          delta,
        );
        if (updated === null) {
          const current = await this.requireCurrent(response.id, response.ownerId);
          if (this.isTerminal(current)) {
            response = current;
            reachedTerminal = true;
            yield this.terminalEvent(current);
            return;
          }
          throw new Error('Assistant response lost its streaming lease');
        }
        response = updated;
        yield {
          type: 'response.delta',
          responseId: response.id,
          sequence: response.sequence,
          occurredAt: this.clock.now().toISOString(),
          delta,
        };
      }
      if (completionMetadata === null) {
        throw new Error('Language model stream ended without completion metadata');
      }
      const completed = await this.responses.complete(
        response.id,
        response.ownerId,
        response.sequence,
        this.clock.now(),
        completionMetadata,
      );
      if (completed === null) {
        response = await this.requireCurrent(response.id, response.ownerId);
      } else {
        response = completed;
      }
      response = await this.recoverContextEvents(response);
      if (
        completed !== null &&
        response.status === 'completed' &&
        (response.inferenceSelection?.contextPolicy === 'sabio-ostar-context-v1' ||
          response.inferenceSelection?.contextPolicy === 'sabio-canonical-library-v1' ||
          response.inferenceSelection?.contextPolicy === 'sabio-organism-v1')
      ) {
        await this.refreshContinuity(response);
        await this.observeCompletion(response);
      }
      reachedTerminal = this.isTerminal(response);
      yield this.terminalEvent(response);
    } catch (error: unknown) {
      if (signal.aborted || this.isAbortError(error)) {
        const cancelled = await this.responses.cancel(
          response.id,
          response.ownerId,
          this.clock.now(),
        );
        if (cancelled !== null) {
          response = cancelled;
          reachedTerminal = true;
          yield this.terminalEvent(cancelled);
        }
        return;
      }
      const failed = await this.responses.fail(
        response.id,
        response.ownerId,
        response.sequence,
        this.clock.now(),
        error instanceof LanguageModelError ? error.code : 'internal_generation_error',
      );
      if (failed === null) {
        response = await this.requireCurrent(response.id, response.ownerId);
      } else {
        response = failed;
      }
      reachedTerminal = this.isTerminal(response);
      yield this.terminalEvent(response);
    } finally {
      if (!reachedTerminal) {
        await this.responses.cancel(response.id, response.ownerId, this.clock.now());
      }
    }
  }

  private async resolveImage(
    message: UserMessage,
    ownerId: string,
  ): Promise<
    | { descriptor: Omit<PreparedCurrentUserImage, 'provenance'>; resolved: ResolvedInputImage }
    | undefined
  > {
    if (message.imageAttachment === undefined) return undefined;
    if (this.attachments === undefined) throw new Error('Image attachment repository unavailable');
    const attachment = await this.attachments.findOwned(
      message.imageAttachment.id,
      message.conversationId,
      ownerId,
    );
    if (attachment === null) throw new Error('Assistant response image attachment is unavailable');
    const dataUrl = `data:${attachment.mediaType};base64,${attachment.bytes.toString('base64')}`;
    attachment.bytes.fill(0);
    return {
      descriptor: {
        id: attachment.id,
        sourceMessageId: message.id,
        mediaType: attachment.mediaType,
        sha256: attachment.sha256,
        byteLength: attachment.byteLength,
        detail: 'auto' as const,
      },
      resolved: { id: attachment.id, dataUrl },
    };
  }

  private async requireCurrent(responseId: string, ownerId: string): Promise<AssistantResponse> {
    const response = await this.responses.findOwnedById(responseId, ownerId);
    if (response === null) {
      throw new AssistantResponseNotFoundError();
    }
    return response;
  }

  private isTerminal(response: AssistantResponse): boolean {
    return ['completed', 'failed', 'cancelled'].includes(response.status);
  }

  private terminalEvent(response: AssistantResponse): AssistantResponseEvent {
    const base: ResponseEventBase = {
      responseId: response.id,
      sequence: response.sequence,
      occurredAt: (response.finishedAt ?? this.clock.now()).toISOString(),
    };
    if (response.status === 'completed') {
      return { ...base, type: 'response.completed', content: response.content };
    }
    if (response.status === 'failed') {
      return { ...base, type: 'response.failed', failureCode: 'generation_failed' };
    }
    if (response.status === 'cancelled') {
      return { ...base, type: 'response.cancelled' };
    }
    throw new Error('Assistant response is not terminal');
  }

  private isAbortError(error: unknown): boolean {
    return error instanceof Error && error.name === 'AbortError';
  }

  private async recoverContextEvents(response: AssistantResponse): Promise<AssistantResponse> {
    try {
      return await this.contextEvents.recover(response);
    } catch {
      return response;
    }
  }

  private async refreshContinuity(response: AssistantResponse): Promise<void> {
    if (response.finishedAt === null) return;
    try {
      await this.continuity.refreshCompleted({
        ownerId: response.ownerId,
        conversationId: response.conversationId,
        completedResponseId: response.id,
        completedAt: response.finishedAt,
      });
    } catch {
      // The completed response remains authoritative; continuity derivation is fail-open.
    }
  }

  private async observeCompletion(response: AssistantResponse): Promise<void> {
    try {
      await this.completionObserver.observeCompleted(response);
    } catch {
      // The completed response remains authoritative; derived observations are fail-open.
    }
  }
}

function requireKnowledgeReleaseVersion(value: string | null): string {
  if (value === null) throw new Error('Retrieved knowledge requires a release version');
  return value;
}
