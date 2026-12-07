import type { OwnedConversationHistoryReader } from '../../conversations/application/owned-conversation-history-reader';
import { ConversationNotFoundError } from '../../conversations/application/conversation.errors';
import type { GrimorioRetrievalPort } from '../../grimorio/application/ports/grimorio-retrieval.port';
import type {
  ModelRequestPreparer,
  PreparedInferenceRequest,
} from '../../inference/application/model-request-preparer';
import { ConfiguredModelRequestPreparer } from '../../inference/application/model-request-preparer';
import { serializeCanonicalModelRequest } from '../../inference/application/serialize-prepared-model-request';
import {
  NoopActiveConversationMemoryReader,
  type ActiveConversationMemoryReader,
} from '../../conversations/application/active-conversation-memory-reader.port';
import type { PrepareOstarAssistantResponseContextUseCase } from '../../assistant-inference/application/prepare-ostar-assistant-response-context.use-case';
import type { OstarContextPlan } from '../../inference/application/ostar/ostar-context-contracts';
import type { OwnedUserMessageReader } from '../../conversations/application/owned-user-message-reader';
import type { ImageAttachmentRepository } from '../../conversations/application/ports/image-attachment-repository';
import type { PreparedCurrentUserImage } from '../../inference/application/prepared-model-request';
import type { DevelopmentChatRuntimeId } from './development-chat-runtime';

interface DevelopmentOstarRecord {
  readonly layer: OstarContextPlan['activeState'][number]['layer'];
  readonly status: OstarContextPlan['activeState'][number]['status'];
  readonly content: string;
  readonly version: number;
  readonly documentTrust?: OstarContextPlan['activeState'][number]['documentTrust'];
}

interface DevelopmentOstarPreparedRequest {
  readonly candidate: OstarContextPlan['candidate'];
  readonly identity: OstarContextPlan['identity'];
  readonly policy: OstarContextPlan['policy'];
  readonly route: OstarContextPlan['route'];
  readonly responseMode: OstarContextPlan['responseMode'];
  readonly asOf: string;
  readonly sourceTurns: readonly Omit<OstarContextPlan['sourceTurns'][number], 'id'>[];
  readonly activeState: readonly DevelopmentOstarRecord[];
  readonly memories: readonly DevelopmentOstarRecord[];
  readonly relationalPacts: readonly DevelopmentOstarRecord[];
  readonly sharedWorldPalette: {
    readonly usagePolicy: OstarContextPlan['sharedWorldPalette']['usagePolicy'];
    readonly anchors: readonly DevelopmentOstarRecord[];
  };
  readonly documents: readonly DevelopmentOstarRecord[];
  readonly canonicalBase?: OstarContextPlan['canonicalBase'];
  readonly references: readonly DevelopmentOstarRecord[];
  readonly currentMessage: Omit<OstarContextPlan['currentMessage'], 'turnId'>;
  readonly pendingEvents: readonly Pick<
    OstarContextPlan['pendingEvents'][number],
    'type' | 'applyAfter'
  >[];
  readonly generationGate: OstarContextPlan['generationGate'];
  readonly diagnostics: Omit<
    OstarContextPlan['diagnostics'],
    'selectedIds' | 'excluded' | 'sourceTurns' | 'selectionDecisions'
  > & {
    readonly excludedReasons: readonly OstarContextPlan['diagnostics']['excluded'][number]['reason'][];
    readonly selectionReasons: readonly OstarContextPlan['diagnostics']['selectionDecisions'][number]['reason'][];
  };
  readonly planHash: string;
}

export interface DevelopmentChatContextPreview {
  runtimeId: DevelopmentChatRuntimeId;
  execution: { mode: 'deterministic' | 'openai'; model: string };
  contextPolicySelection: string;
  knowledgeReleaseVersion: string | null;
  preparedRequest: PreparedInferenceRequest | DevelopmentOstarPreparedRequest;
  canonicalPreparedRequest: string;
  estimatesAreApproximate: true;
  outputTokenLimit: number;
}

export class DevelopmentChatContextSourceError extends Error {
  constructor(readonly reason: 'source_required' | 'source_content_mismatch') {
    super(`Development chat context source is invalid: ${reason}`);
    this.name = 'DevelopmentChatContextSourceError';
  }
}

export class PreviewDevelopmentChatContextUseCase {
  constructor(
    private readonly grimorio: GrimorioRetrievalPort,
    private readonly historyReader: OwnedConversationHistoryReader,
    private readonly model: string,
    private readonly maxOutputTokens: number,
    private readonly requestPreparer: ModelRequestPreparer = new ConfiguredModelRequestPreparer(
      'conversation-context-v1',
    ),
    private readonly memories: ActiveConversationMemoryReader = new NoopActiveConversationMemoryReader(),
    private readonly ostarContext: PrepareOstarAssistantResponseContextUseCase | null = null,
    private readonly messages?: OwnedUserMessageReader,
    private readonly attachments?: ImageAttachmentRepository,
  ) {}

  async execute(input: {
    ownerId: string;
    conversationId?: string;
    sourceMessageId?: string;
    message: string;
    runtimeId?: DevelopmentChatRuntimeId;
    selection?: { mode: 'deterministic' | 'openai'; model: string };
    contextPolicy?:
      | 'conversation-context-v1'
      | 'context-convivencia-policy'
      | 'sabio-ostar-context-v1'
      | 'sabio-canonical-library-v1'
      | 'sabio-organism-v1';
  }): Promise<DevelopmentChatContextPreview> {
    const selection = input.selection ?? { mode: 'openai' as const, model: this.model };
    const runtimeId =
      input.runtimeId ??
      (input.contextPolicy === 'sabio-organism-v1'
        ? 'organism-v1'
        : input.contextPolicy === 'sabio-canonical-library-v1'
          ? 'canonical-library-v1'
          : 'ostar-v1');
    const currentUserImage = await this.resolveCurrentUserImage(input);
    if (
      input.contextPolicy === 'sabio-ostar-context-v1' ||
      input.contextPolicy === 'sabio-canonical-library-v1' ||
      input.contextPolicy === 'sabio-organism-v1'
    ) {
      if (
        this.ostarContext === null ||
        input.conversationId === undefined ||
        input.sourceMessageId === undefined
      ) {
        throw new DevelopmentChatContextSourceError('source_required');
      }
      const prepared = await this.ostarContext.execute({
        ownerId: input.ownerId,
        conversationId: input.conversationId,
        sourceMessageId: input.sourceMessageId,
        requireLiveSelector:
          selection.mode === 'openai' && input.contextPolicy !== 'sabio-organism-v1',
        ...(input.contextPolicy === 'sabio-canonical-library-v1'
          ? { useCanonicalLibrary: true }
          : input.contextPolicy === 'sabio-organism-v1'
            ? { useSabioOrganism: true }
            : {}),
      });
      if (prepared.plan.currentMessage.content !== input.message) {
        throw new DevelopmentChatContextSourceError('source_content_mismatch');
      }
      const preparedRequest = createDevelopmentOstarPreparedRequest(prepared.plan);
      return {
        runtimeId,
        execution: selection,
        contextPolicySelection: input.contextPolicy,
        knowledgeReleaseVersion: null,
        preparedRequest,
        canonicalPreparedRequest: JSON.stringify(preparedRequest),
        estimatesAreApproximate: true,
        outputTokenLimit: this.maxOutputTokens,
      };
    }
    const result =
      input.message.length === 0
        ? { releaseId: null, releaseVersion: null, chunks: [] }
        : await this.grimorio.retrieve({
            query: input.message,
            limit: 5,
            tokenBudget: 2_000,
          });
    const persistedHistory =
      input.conversationId === undefined
        ? []
        : await this.historyReader.readOwnedConversationHistory(
            input.conversationId,
            input.ownerId,
          );
    if (persistedHistory === null) throw new ConversationNotFoundError();
    const history = persistedHistory
      .filter((turn) => turn.sourceMessageId !== input.sourceMessageId)
      .filter((turn) => turn.content.trim().length > 0)
      .slice(-20);
    const memories =
      input.conversationId === undefined
        ? []
        : await this.memories.readRelevant({
            ownerId: input.ownerId,
            conversationId: input.conversationId,
            currentMessageId: 'preview-current-message',
            currentMessage: input.message,
          });
    const requestPreparer =
      input.contextPolicy === undefined
        ? this.requestPreparer
        : new ConfiguredModelRequestPreparer(input.contextPolicy);
    const preparedRequest = requestPreparer.prepare({
      ownerId: input.ownerId,
      currentUserMessage: input.message,
      ...(input.sourceMessageId === undefined
        ? {}
        : { currentSourceMessageId: input.sourceMessageId }),
      ...(currentUserImage === undefined ? {} : { currentUserImage }),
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
      ...(result.chunks.length === 0
        ? {}
        : {
            grimorio: {
              releaseVersion: requireKnowledgeReleaseVersion(result.releaseVersion),
              chunks: result.chunks,
            },
          }),
    });
    return {
      runtimeId,
      execution: selection,
      contextPolicySelection: requestPreparer.policy,
      knowledgeReleaseVersion: result.releaseVersion,
      preparedRequest,
      canonicalPreparedRequest: serializeCanonicalModelRequest(preparedRequest),
      estimatesAreApproximate: true,
      outputTokenLimit: this.maxOutputTokens,
    };
  }

  private async resolveCurrentUserImage(input: {
    ownerId: string;
    conversationId?: string;
    sourceMessageId?: string;
    message: string;
  }): Promise<Omit<PreparedCurrentUserImage, 'provenance'> | undefined> {
    if (
      input.conversationId === undefined ||
      input.sourceMessageId === undefined ||
      this.messages === undefined
    ) {
      return undefined;
    }
    const source = await this.messages.findOwnedReference(
      input.conversationId,
      input.sourceMessageId,
      input.ownerId,
    );
    if (source === null) throw new DevelopmentChatContextSourceError('source_required');
    if (source.content !== input.message) {
      throw new DevelopmentChatContextSourceError('source_content_mismatch');
    }
    if (source.imageAttachment === undefined) return undefined;
    if (this.attachments === undefined) {
      throw new DevelopmentChatContextSourceError('source_required');
    }
    const attachment = await this.attachments.findOwned(
      source.imageAttachment.id,
      input.conversationId,
      input.ownerId,
    );
    if (attachment === null) throw new DevelopmentChatContextSourceError('source_required');
    return Object.freeze({
      id: attachment.id,
      sourceMessageId: input.sourceMessageId,
      mediaType: attachment.mediaType,
      sha256: attachment.sha256,
      byteLength: attachment.byteLength,
      detail: 'auto' as const,
    });
  }
}

function createDevelopmentOstarPreparedRequest(
  plan: OstarContextPlan,
): DevelopmentOstarPreparedRequest {
  const records = (values: OstarContextPlan['activeState']): DevelopmentOstarRecord[] =>
    values.map(({ layer, status, content, version, documentTrust }) => ({
      layer,
      status,
      content,
      version,
      ...(documentTrust === undefined ? {} : { documentTrust }),
    }));
  return Object.freeze({
    candidate: plan.candidate,
    identity: plan.identity,
    policy: plan.policy,
    route: plan.route,
    responseMode: plan.responseMode,
    asOf: plan.asOf,
    sourceTurns: plan.sourceTurns.map(({ role, content, createdAt, purpose }) => ({
      role,
      content,
      createdAt,
      purpose,
    })),
    activeState: records(plan.activeState),
    memories: records(plan.memories),
    relationalPacts: records(plan.relationalPacts),
    sharedWorldPalette: Object.freeze({
      usagePolicy: plan.sharedWorldPalette.usagePolicy,
      anchors: records(plan.sharedWorldPalette.anchors),
    }),
    documents: records(plan.documents),
    ...(plan.canonicalBase === undefined ? {} : { canonicalBase: plan.canonicalBase }),
    references: records(plan.references),
    currentMessage: Object.freeze({
      role: plan.currentMessage.role,
      content: plan.currentMessage.content,
      ...(plan.currentMessage.hasImage === true ? { hasImage: true } : {}),
      createdAt: plan.currentMessage.createdAt,
    }),
    pendingEvents: plan.pendingEvents.map(({ type, applyAfter }) => ({ type, applyAfter })),
    generationGate: plan.generationGate,
    diagnostics: Object.freeze({
      identity: plan.diagnostics.identity,
      policy: plan.diagnostics.policy,
      route: plan.diagnostics.route,
      responseMode: plan.diagnostics.responseMode,
      selector: plan.diagnostics.selector,
      selectorEffective: plan.diagnostics.selectorEffective,
      selectorCalled: plan.diagnostics.selectorCalled,
      selectorModel: plan.diagnostics.selectorModel,
      fallbackUsed: plan.diagnostics.fallbackUsed,
      candidateCountByLayer: plan.diagnostics.candidateCountByLayer,
      selectedCountByLayer: plan.diagnostics.selectedCountByLayer,
      excludedReasons: plan.diagnostics.excluded.map(({ reason }) => reason),
      selectionReasons: plan.diagnostics.selectionDecisions.map(({ reason }) => reason),
      estimatedTokensByLayer: plan.diagnostics.estimatedTokensByLayer,
      currentMessageOccurrenceCount: plan.diagnostics.currentMessageOccurrenceCount,
      pendingEventTypes: plan.diagnostics.pendingEventTypes,
      generationGateReasons: plan.diagnostics.generationGateReasons,
      invariantViolations: plan.diagnostics.invariantViolations,
    }),
    planHash: plan.planHash,
  });
}

function requireKnowledgeReleaseVersion(value: string | null): string {
  if (value === null) throw new Error('Retrieved knowledge requires a release version');
  return value;
}
