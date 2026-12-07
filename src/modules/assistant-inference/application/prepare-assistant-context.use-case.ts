import { getDefinitionBinding } from '../../../definition-contract/definition-bindings';
import type {
  ApprovedGrimorioContextDocument,
  ApprovedGrimorioContextPort,
} from '../../grimorio/application/ports/approved-grimorio-context.port';
import type {
  OstarContextCommand,
  OstarContextPlan,
  OstarContextRecord,
  OstarContextSignals,
  OstarOrdinaryContextSelector,
  OstarSelectorLimits,
} from '../../inference/application/ostar/ostar-context-contracts';
import { prepareOstarContext } from '../../inference/application/ostar/prepare-ostar-context';
import { filterOstarContextCandidates } from '../../inference/application/ostar/prepare-ostar-context';
import { classifyOstarHistorySemanticType } from '../../inference/application/ostar/classify-ostar-context-relevance';
import type {
  MemoryContextQueryPort,
  MemoryContextRecord,
} from '../../memory/application/memory-context-query.port';
import type {
  AssistantResponseContextProvenance,
  AssistantResponseContextSelectedDocument,
  AssistantResponseContextSelectedMemory,
} from '../../conversations/domain/assistant-response';
import type {
  OwnedConversationHistoryReader,
  OwnedConversationHistoryTurn,
} from '../../conversations/application/owned-conversation-history-reader';
import type { OstarSourceTurnPurpose } from '../../inference/application/ostar/ostar-context-contracts';
import {
  deriveOstarDocumentIntent,
  type OstarDocumentIntentDiagnostics,
} from './derive-ostar-document-intent';
import type { ContinuityNoteContext } from '../../inference/application/continuity-note-context';
import type { OstarCanonicalBase } from '../../inference/application/ostar/ostar-context-contracts';

const DEFAULT_HISTORY_TURN_LIMIT = getDefinitionBinding<number>(
  'modules/assistant-inference/application/runtime-context-settings',
  'CONTEXT_HISTORY_TURN_LIMIT',
);
const MEMORY_LIMIT = getDefinitionBinding<number>(
  'modules/assistant-inference/application/runtime-context-settings',
  'CONTEXT_MEMORY_LIMIT',
);

type NativeHistoryTurn = OwnedConversationHistoryTurn & {
  readonly purpose: OstarSourceTurnPurpose;
};

export interface PrepareAssistantContextInput {
  readonly commandId: string;
  readonly ownerId: string;
  readonly relationshipId: string;
  readonly conversationId: string;
  readonly asOf: Date;
  readonly currentTurn: {
    readonly id: string;
    readonly content: string;
    readonly hasImage?: boolean;
    readonly createdAt: Date;
  };
  readonly signals: OstarContextSignals;
  readonly selectorLimits: OstarSelectorLimits;
  readonly nativeHistoryLimit?: {
    readonly maxTurns: number;
    readonly maxEstimatedTokens: number;
  };
  readonly continuityPortrait?: {
    readonly context: ContinuityNoteContext;
    readonly sourceFingerprints: readonly string[];
  };
  readonly approvedDocuments?: readonly ApprovedGrimorioContextDocument[];
  readonly canonicalBase?: OstarCanonicalBase;
  readonly selectorOverride?: OstarOrdinaryContextSelector;
  readonly includeMemories?: boolean;
}

export interface PrepareAssistantContextResult {
  readonly plan: OstarContextPlan;
  readonly provenance: AssistantResponseContextProvenance;
  readonly documentIntentDiagnostics: OstarDocumentIntentDiagnostics;
}

export class PrepareAssistantContextUseCase {
  constructor(
    private readonly history: OwnedConversationHistoryReader,
    private readonly memories: MemoryContextQueryPort,
    private readonly documents: ApprovedGrimorioContextPort,
    private readonly selector: OstarOrdinaryContextSelector,
  ) {}

  async execute(input: PrepareAssistantContextInput): Promise<PrepareAssistantContextResult> {
    const historyTurnLimit = input.nativeHistoryLimit?.maxTurns ?? DEFAULT_HISTORY_TURN_LIMIT;
    const [history, previousChapter, memories, documents] = await Promise.all([
      this.history.readOwnedConversationHistory(input.conversationId, input.ownerId, {
        asOf: input.asOf,
        maximumSourceMessages: historyTurnLimit + 1,
      }),
      input.nativeHistoryLimit === undefined
        ? Promise.resolve(null)
        : this.history.readOwnedPreviousConversationHistory(input.conversationId, input.ownerId, {
            asOf: input.asOf,
            maximumSourceMessages: historyTurnLimit,
          }),
      input.includeMemories === false
        ? Promise.resolve([])
        : this.memories.readOwned({
            ownerId: input.ownerId,
            conversationId: input.conversationId,
            asOf: input.asOf,
            currentSourceMessageId: input.currentTurn.id,
            limit: MEMORY_LIMIT,
          }),
      input.approvedDocuments === undefined
        ? this.documents.readApproved(input.asOf)
        : Promise.resolve(input.approvedDocuments),
    ]);
    if (history === null) throw new Error('Owned conversation is unavailable');
    const documentIntent = deriveOstarDocumentIntent({
      currentMessage: input.currentTurn.content,
      documents: input.canonicalBase === undefined ? documents : [],
      ...(input.signals.explicitDocument === undefined
        ? {}
        : { providedSignal: input.signals.explicitDocument }),
    });
    const signals: OstarContextSignals =
      documentIntent.signal === undefined
        ? input.signals
        : Object.freeze({
            ...input.signals,
            explicitDocument: documentIntent.signal,
          });
    const boundedHistory =
      input.nativeHistoryLimit === undefined ? history.slice(-DEFAULT_HISTORY_TURN_LIMIT) : history;
    const adjacentHistory = boundedHistory.filter(
      (turn) =>
        turn.turnId !== input.currentTurn.id && turn.sourceUserMessageId !== input.currentTurn.id,
    );
    const bridgeHistory = previousChapter?.turns ?? [];
    const nativeHistoryPool = [
      ...bridgeHistory.map((turn) => ({ ...turn, purpose: 'chapter_bridge' as const })),
      ...adjacentHistory.map((turn) => ({ ...turn, purpose: 'local_reference' as const })),
    ]
      .filter((turn) => turn.content.trim().length > 0)
      .sort((left, right) => left.createdAt.getTime() - right.createdAt.getTime());
    const nativeHistory =
      input.nativeHistoryLimit === undefined
        ? nativeHistoryPool
        : selectNativeHistory(nativeHistoryPool, input.nativeHistoryLimit);
    const nativeHistoryIds = new Set(nativeHistory.map(({ turnId }) => turnId));
    const candidateHistory =
      input.nativeHistoryLimit === undefined
        ? boundedHistory
        : boundedHistory.filter(
            (turn) =>
              nativeHistoryIds.has(turn.turnId) ||
              turn.turnId === input.currentTurn.id ||
              turn.sourceUserMessageId === input.currentTurn.id,
          );
    const textualCandidateHistory = candidateHistory.filter(
      (turn) => turn.content.trim().length > 0,
    );
    const candidates = [
      ...textualCandidateHistory.map((turn) => historyRecord(input, turn)),
      ...memories.map((memory) => memoryRecord(input, memory)),
      ...documents.map((document) => documentRecord(input, document)),
    ];
    const command: OstarContextCommand = {
      id: input.commandId,
      ownerId: input.ownerId,
      relationshipId: input.relationshipId,
      asOf: input.asOf.toISOString(),
      currentTurn: {
        id: input.currentTurn.id,
        content: input.currentTurn.content,
        ...(input.currentTurn.hasImage === true ? { hasImage: true } : {}),
        createdAt: input.currentTurn.createdAt.toISOString(),
      },
      adjacentTurns: nativeHistory.map((turn) => ({
        id: turn.turnId,
        role: turn.role,
        content: turn.content,
        createdAt: turn.createdAt.toISOString(),
      })),
      candidates,
      signals:
        input.nativeHistoryLimit === undefined
          ? signals
          : withNativeHistoryReferences(
              signals,
              nativeHistory.map((turn) => ({
                turnId: turn.turnId,
                purpose: turn.purpose,
              })),
            ),
      selectorLimits: input.selectorLimits,
      ...(input.continuityPortrait === undefined
        ? {}
        : { continuityNote: input.continuityPortrait.context }),
      ...(input.canonicalBase === undefined ? {} : { canonicalBase: input.canonicalBase }),
    };
    const selector =
      input.canonicalBase === undefined
        ? (input.selectorOverride ?? this.selector)
        : await preselectCanonicalContext(command, input.selectorOverride ?? this.selector);
    const plan = await prepareOstarContext(command, selector);
    return Object.freeze({
      plan,
      provenance: createProvenance(plan, memories, documents, input.continuityPortrait),
      documentIntentDiagnostics: documentIntent.diagnostics,
    });
  }
}

async function preselectCanonicalContext(
  command: OstarContextCommand,
  selector: OstarOrdinaryContextSelector,
): Promise<OstarOrdinaryContextSelector> {
  const eligible = filterOstarContextCandidates(command).eligible.filter(
    (record) =>
      record.layer !== 'state' && command.selectorLimits.allowedLayers.includes(record.layer),
  );
  const selected =
    eligible.length === 0
      ? {
          selectedIds: Object.freeze([]),
          selector: Object.freeze({ ...selector.descriptor, fallback: false }),
        }
      : await selector.select({
          commandId: command.id,
          route: 'ordinary-remote-selection',
          currentUserMessage: command.currentTurn.content,
          recentConversation: Object.freeze(
            command.adjacentTurns.map(({ role, content }) => Object.freeze({ role, content })),
          ),
          candidates: Object.freeze(eligible),
          limits: command.selectorLimits,
        });
  return Object.freeze({
    descriptor: selector.descriptor,
    select: () => Promise.resolve(selected),
  });
}

function selectNativeHistory(
  history: readonly NativeHistoryTurn[],
  limit: NonNullable<PrepareAssistantContextInput['nativeHistoryLimit']>,
): readonly NativeHistoryTurn[] {
  if (
    !Number.isInteger(limit.maxTurns) ||
    limit.maxTurns < 1 ||
    !Number.isInteger(limit.maxEstimatedTokens) ||
    limit.maxEstimatedTokens < 1
  ) {
    throw new Error('nativeHistoryLimit must contain positive turn and token limits');
  }
  const exchanges = groupNativeHistoryExchanges(history);
  const selected: NativeHistoryTurn[] = [];
  let estimatedTokens = 0;
  for (let index = exchanges.length - 1; index >= 0; index -= 1) {
    const exchange = exchanges[index];
    if (exchange === undefined || exchange.length === 0) break;
    if (selected.length + exchange.length > limit.maxTurns) break;
    const exchangeTokens = exchange.reduce(
      (total, turn) => total + estimateTextTokens(turn.content),
      0,
    );
    if (estimatedTokens + exchangeTokens > limit.maxEstimatedTokens) break;
    selected.unshift(...exchange);
    estimatedTokens += exchangeTokens;
  }
  return Object.freeze(selected);
}

function groupNativeHistoryExchanges(
  history: readonly NativeHistoryTurn[],
): readonly (readonly NativeHistoryTurn[])[] {
  const exchanges: NativeHistoryTurn[][] = [];
  const bySourceUserMessageId = new Map<string, NativeHistoryTurn[]>();
  for (const turn of history) {
    let exchange = bySourceUserMessageId.get(turn.sourceUserMessageId);
    if (exchange === undefined) {
      exchange = [];
      bySourceUserMessageId.set(turn.sourceUserMessageId, exchange);
      exchanges.push(exchange);
    }
    exchange.push(turn);
  }
  return Object.freeze(
    exchanges.map((exchange) =>
      Object.freeze(
        exchange[0]?.role === 'user' && exchange.slice(1).every(({ role }) => role === 'assistant')
          ? exchange
          : [],
      ),
    ),
  );
}

function withNativeHistoryReferences(
  signals: OstarContextSignals,
  nativeHistory: NonNullable<OstarContextSignals['localReferences']>,
): OstarContextSignals {
  const existing = signals.localReferences ?? [];
  const byTurnId = new Map(
    [...existing, ...nativeHistory].map((reference) => [reference.turnId, reference]),
  );
  return Object.freeze({
    ...signals,
    localReferences: Object.freeze([...byTurnId.values()]),
  });
}

function historyRecord(
  input: PrepareAssistantContextInput,
  turn: OwnedConversationHistoryTurn,
): OstarContextRecord {
  const record: OstarContextRecord = {
    id: turn.turnId,
    ownerId: input.ownerId,
    relationshipId: input.relationshipId,
    layer: 'state' as const,
    status: 'confirmed',
    availableFrom: turn.createdAt.toISOString(),
    lineageId: turn.turnId,
    version: 1,
    sourceIds: Object.freeze([turn.sourceUserMessageId]),
    content: turn.content,
    estimatedTokens: estimateTextTokens(turn.content),
    sourceRole: turn.role,
    semanticType: classifyOstarHistorySemanticType(turn.role, turn.content),
  };
  if (turn.sourceUserMessageId === input.currentTurn.id) {
    return Object.freeze({ ...record, createdByTurnId: input.currentTurn.id });
  }
  return Object.freeze(record);
}

function memoryRecord(
  input: PrepareAssistantContextInput,
  memory: MemoryContextRecord,
): OstarContextRecord {
  const record: OstarContextRecord = {
    id: memory.id,
    ownerId: input.ownerId,
    relationshipId: input.relationshipId,
    layer: memoryLayer(memory),
    status: memory.status === 'proposed' ? 'candidate' : 'confirmed',
    availableFrom: memory.createdAt.toISOString(),
    lineageId: memory.id,
    version: memory.version,
    sourceIds: Object.freeze(memory.sources.map((source) => source.messageId)),
    content: memory.content,
    estimatedTokens: estimateTextTokens(memory.content),
    sourceRole: 'application',
    semanticType: 'memory',
  };
  if (memory.sources.some((source) => source.messageId === input.currentTurn.id)) {
    return Object.freeze({ ...record, createdByTurnId: input.currentTurn.id });
  }
  return Object.freeze(record);
}

function documentRecord(
  input: PrepareAssistantContextInput,
  document: ApprovedGrimorioContextDocument,
): OstarContextRecord {
  return Object.freeze({
    id: document.id,
    ownerId: input.ownerId,
    relationshipId: input.relationshipId,
    layer: 'document' as const,
    status: 'confirmed' as const,
    availableFrom: document.availableFrom.toISOString(),
    lineageId: document.documentVersionId,
    version: document.version,
    sourceIds: Object.freeze([
      document.releaseId,
      document.documentVersionId,
      document.contentHash,
    ]),
    content: document.content,
    estimatedTokens: estimateTextTokens(document.content),
    documentTrust: document.trust,
    title: document.title,
    aliases: document.aliases,
    tags: document.tags,
    semanticDescription: document.semanticDescription,
    sourceRole: 'application',
    semanticType: document.aliases.length > 0 ? 'project_foundation' : 'reference',
  });
}

function memoryLayer(memory: MemoryContextRecord): OstarContextRecord['layer'] {
  if (memory.kind === 'relational_pact') return 'relational_pact';
  if (memory.kind === 'shared_world' || memory.kind === 'symbol') return 'shared_world';
  return 'memory';
}

function createProvenance(
  plan: OstarContextPlan,
  memories: readonly MemoryContextRecord[],
  documents: readonly ApprovedGrimorioContextDocument[],
  continuityPortrait: PrepareAssistantContextInput['continuityPortrait'],
): AssistantResponseContextProvenance {
  const selectedIds = new Set(plan.diagnostics.selectedIds);
  const selectedMemories: AssistantResponseContextSelectedMemory[] = memories
    .filter((memory) => selectedIds.has(memory.id))
    .map((memory) => ({ memoryId: memory.id, version: memory.version }));
  const selectedDocuments: AssistantResponseContextSelectedDocument[] = documents
    .filter((document) => selectedIds.has(document.id))
    .map((document) => ({
      releaseId: document.releaseId,
      documentVersionId: document.documentVersionId,
      chunkId: document.id,
      contentHash: document.contentHash,
    }));
  return Object.freeze({
    candidateId: plan.candidate.id,
    policy: Object.freeze({
      id: plan.policy.id,
      version: plan.policy.version,
      contentHash: plan.policy.contentHash,
    }),
    asOf: new Date(plan.asOf),
    route: plan.route,
    planHash: plan.planHash,
    selector: Object.freeze({
      called: plan.diagnostics.selectorCalled,
      model: plan.diagnostics.selectorModel,
      fallback: plan.diagnostics.fallbackUsed,
    }),
    ...(continuityPortrait === undefined
      ? {}
      : {
          continuityPortrait: Object.freeze({
            sourceFingerprints: Object.freeze([...continuityPortrait.sourceFingerprints]),
          }),
        }),
    sourceTurns: Object.freeze(
      plan.sourceTurns.map((turn) => ({ turnId: turn.id, purpose: turn.purpose })),
    ),
    memories: Object.freeze(selectedMemories),
    documents: Object.freeze(selectedDocuments),
    pendingEvents: Object.freeze(
      plan.pendingEvents.map((event) => ({ eventId: event.id, type: event.type })),
    ),
    generationGate: Object.freeze({
      status: plan.generationGate.status,
      reasons: Object.freeze([...plan.generationGate.reasons]),
    }),
  });
}

function estimateTextTokens(content: string): number {
  return Math.max(1, Math.ceil(content.length / 4));
}
