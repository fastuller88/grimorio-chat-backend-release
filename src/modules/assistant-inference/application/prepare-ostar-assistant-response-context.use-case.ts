import { getDefinitionBinding } from '../../../definition-contract/definition-bindings';
import type { OstarSelectorLimits } from '../../inference/application/ostar/ostar-context-contracts';
import type { ConversationRepository } from '../../conversations/application/ports/conversation-repository';
import { AssistantResponseSourceMessageNotFoundError } from '../../conversations/application/conversation.errors';
import type {
  PrepareAssistantContextResult,
  PrepareAssistantContextUseCase,
} from './prepare-assistant-context.use-case';
import { createAssistantResponsePendingContextEvents } from './create-assistant-response-pending-context-events';
import type { MemoryContextQueryPort } from '../../memory/application/memory-context-query.port';
import {
  deriveOstarMemoryTransition,
  type OstarMemoryIntentDiagnostics,
  requiresOstarMemoryTransitionCandidates,
} from './derive-ostar-memory-transition';
import type { GrimorioScopeResolverPort } from '../../conversations/application/grimorio-scope-resolver.port';
import type { PrepareContinuityPortraitUseCase } from './prepare-continuity-portrait.use-case';
import type { OrganicLineageStorePort } from '../../inference/application/lineage/organic-lineage-laboratory.store';
import {
  prepareOrganicLineageGuidance,
  type OrganicLineageGuidance,
} from '../../inference/application/lineage/prepare-organic-lineage-guidance';
import { createHash } from 'node:crypto';
import type {
  CanonicalSabioLibraryPort,
  SabioOrganismLibrary,
} from '../../grimorio/application/ports/canonical-sabio-library.port';
import type { ApprovedGrimorioContextDocument } from '../../grimorio/application/ports/approved-grimorio-context.port';
import type { OstarOrdinaryContextSelector } from '../../inference/application/ostar/ostar-context-contracts';

export interface SabioRuntimeExtensions {
  readonly memory: 'enabled' | 'disabled';
  readonly continuity: 'enabled' | 'disabled';
  readonly lineage: 'enabled' | 'disabled';
}

export const OSTAR_RUNTIME_SELECTOR_LIMITS = getDefinitionBinding<OstarSelectorLimits>(
  'modules/assistant-inference/application/runtime-context-settings',
  'OSTAR_RUNTIME_SELECTOR_LIMITS',
);
export const OSTAR_RUNTIME_NATIVE_HISTORY_LIMIT = getDefinitionBinding<{
  readonly maxTurns: number;
  readonly maxEstimatedTokens: number;
}>(
  'modules/assistant-inference/application/runtime-context-settings',
  'OSTAR_RUNTIME_NATIVE_HISTORY_LIMIT',
);
export const CANONICAL_LIBRARY_RUNTIME_SELECTOR_LIMITS = getDefinitionBinding<OstarSelectorLimits>(
  'modules/assistant-inference/application/runtime-context-settings',
  'CANONICAL_LIBRARY_RUNTIME_SELECTOR_LIMITS',
);
const CONTEXT_MEMORY_LIMIT = getDefinitionBinding<number>(
  'modules/assistant-inference/application/runtime-context-settings',
  'CONTEXT_MEMORY_LIMIT',
);

export class OstarLiveSelectorUnavailableError extends Error {
  readonly reason = 'live_selector_unavailable';

  constructor() {
    super(
      'Live O* evaluation requires OSTAR_CONTEXT_CANDIDATE_ENABLED=true and a configured remote selector',
    );
    this.name = 'OstarLiveSelectorUnavailableError';
  }
}

export class PrepareOstarAssistantResponseContextUseCase {
  constructor(
    private readonly conversations: ConversationRepository,
    private readonly prepareContext: PrepareAssistantContextUseCase,
    private readonly memories: MemoryContextQueryPort,
    private readonly scopes?: GrimorioScopeResolverPort,
    private readonly continuityPortraits?: Pick<PrepareContinuityPortraitUseCase, 'execute'>,
    private readonly organicLineage?: OrganicLineageStorePort,
    private readonly canonicalLibrary?: CanonicalSabioLibraryPort,
    private readonly canonicalSelector?: OstarOrdinaryContextSelector,
    private readonly extensions: SabioRuntimeExtensions = {
      memory: 'enabled',
      continuity: 'enabled',
      lineage: 'enabled',
    },
    private readonly nativeHistoryLimit: NonNullable<
      Parameters<PrepareAssistantContextUseCase['execute']>[0]['nativeHistoryLimit']
    > = OSTAR_RUNTIME_NATIVE_HISTORY_LIMIT,
  ) {}

  async execute(input: {
    readonly ownerId: string;
    readonly conversationId: string;
    readonly sourceMessageId: string;
    readonly requireLiveSelector?: boolean;
    readonly useCanonicalLibrary?: boolean;
    readonly useSabioOrganism?: boolean;
  }): Promise<
    PrepareAssistantContextResult & {
      readonly pendingContextEvents: ReturnType<typeof createAssistantResponsePendingContextEvents>;
      readonly memoryIntentDiagnostics: OstarMemoryIntentDiagnostics;
      readonly organicLineageGuidance: OrganicLineageGuidance;
    }
  > {
    const sourceMessage = await this.conversations.findOwnedUserMessageById(
      input.sourceMessageId,
      input.conversationId,
      input.ownerId,
    );
    if (sourceMessage === null) throw new AssistantResponseSourceMessageNotFoundError();
    const continuityPortrait = await this.readContinuityPortrait({
      ownerId: input.ownerId,
      conversationId: input.conversationId,
      asOf: sourceMessage.createdAt,
    });
    const organicLineageGuidance = await this.readOrganicLineageGuidance({
      ownerId: input.ownerId,
      conversationId: input.conversationId,
      asOf: sourceMessage.createdAt,
    });
    const memoryCandidates =
      this.extensions.memory === 'enabled' &&
      requiresOstarMemoryTransitionCandidates(sourceMessage.content)
        ? await this.memories.readOwned({
            ownerId: input.ownerId,
            conversationId: input.conversationId,
            asOf: sourceMessage.createdAt,
            currentSourceMessageId: sourceMessage.id,
            limit: CONTEXT_MEMORY_LIMIT,
          })
        : [];
    const derived =
      this.extensions.memory === 'enabled'
        ? deriveOstarMemoryTransition({
            currentMessage: {
              id: sourceMessage.id,
              content: sourceMessage.content,
            },
            candidates: memoryCandidates,
            asOf: sourceMessage.createdAt,
          })
        : Object.freeze({
            transition: undefined,
            diagnostics: Object.freeze({
              reasons: Object.freeze(['transition_not_derived' as const]),
              candidateCount: 0,
            }),
          });
    if (input.useCanonicalLibrary === true && input.useSabioOrganism === true) {
      throw new Error('Canonical selection and Sabio organism cannot be enabled together');
    }
    const organism = input.useSabioOrganism === true;
    const canonical =
      input.useCanonicalLibrary === true ? this.requireCanonicalLibrary().load() : undefined;
    const organismLibrary = organism ? this.requireCanonicalLibrary().loadOrganism() : undefined;
    const canonicalBase =
      organismLibrary === undefined
        ? canonical === undefined
          ? undefined
          : canonicalSelectionBase(canonical)
        : sabioOrganismBase(organismLibrary);
    const prepared = await this.prepareContext.execute({
      commandId: sourceMessage.id,
      ownerId: input.ownerId,
      relationshipId: input.conversationId,
      conversationId: input.conversationId,
      asOf: sourceMessage.createdAt,
      currentTurn: {
        id: sourceMessage.id,
        content: sourceMessage.content,
        ...(sourceMessage.imageAttachment === undefined ? {} : { hasImage: true }),
        createdAt: sourceMessage.createdAt,
      },
      signals: organism
        ? { selfContained: true }
        : derived.transition === undefined
          ? {}
          : {
              transition: derived.transition,
            },
      selectorLimits:
        canonical === undefined
          ? OSTAR_RUNTIME_SELECTOR_LIMITS
          : CANONICAL_LIBRARY_RUNTIME_SELECTOR_LIMITS,
      nativeHistoryLimit: this.nativeHistoryLimit,
      includeMemories: this.extensions.memory === 'enabled',
      ...(continuityPortrait === undefined ? {} : { continuityPortrait }),
      ...(canonicalBase === undefined
        ? {}
        : {
            approvedDocuments:
              organism || canonical === undefined
                ? Object.freeze([])
                : canonicalDocuments(canonical),
            canonicalBase,
            ...(organism
              ? { selectorOverride: DISABLED_CONTEXT_SELECTOR }
              : this.canonicalSelector === undefined
                ? {}
                : { selectorOverride: this.canonicalSelector }),
          }),
    });
    if (
      input.requireLiveSelector === true &&
      !organism &&
      prepared.plan.diagnostics.selectorEffective !== 'openai'
    ) {
      throw new OstarLiveSelectorUnavailableError();
    }
    return Object.freeze({
      ...prepared,
      organicLineageGuidance,
      memoryIntentDiagnostics: derived.diagnostics,
      pendingContextEvents:
        this.extensions.memory === 'disabled'
          ? Object.freeze([])
          : createAssistantResponsePendingContextEvents(prepared.plan, {
              ownerId: input.ownerId,
              conversationId: input.conversationId,
              sourceMessageId: input.sourceMessageId,
            }),
    });
  }

  private requireCanonicalLibrary(): CanonicalSabioLibraryPort {
    if (this.canonicalLibrary === undefined) {
      throw new Error('Canonical Sabio library is unavailable');
    }
    return this.canonicalLibrary;
  }

  private async readOrganicLineageGuidance(input: {
    readonly ownerId: string;
    readonly conversationId: string;
    readonly asOf: Date;
  }): Promise<OrganicLineageGuidance> {
    if (this.extensions.lineage === 'disabled') {
      return Object.freeze({ kind: 'creative_latitude' as const });
    }
    if (this.scopes === undefined || this.organicLineage === undefined) {
      return Object.freeze({ kind: 'creative_latitude' as const });
    }
    try {
      const scope = await this.scopes.resolveOwnedConversationScope(input);
      if (scope === null) return Object.freeze({ kind: 'creative_latitude' as const });
      const snapshot = await this.organicLineage.list(input.ownerId, scope.grimorioId);
      return prepareOrganicLineageGuidance({
        ownerId: input.ownerId,
        relationshipId: scope.grimorioId,
        turnKind: 'ordinary',
        relevantDispositions: snapshot.dispositions,
      });
    } catch {
      return Object.freeze({ kind: 'creative_latitude' as const });
    }
  }

  private async readContinuityPortrait(input: {
    readonly ownerId: string;
    readonly conversationId: string;
    readonly asOf: Date;
  }): ReturnType<PrepareContinuityPortraitUseCase['execute']> {
    if (this.extensions.continuity === 'disabled') return undefined;
    if (this.scopes === undefined || this.continuityPortraits === undefined) {
      return undefined;
    }
    try {
      const scope = await this.scopes.resolveOwnedConversationScope(input);
      if (scope === null) return undefined;
      return await this.continuityPortraits.execute({
        ownerId: input.ownerId,
        grimorioId: scope.grimorioId,
        asOf: input.asOf,
      });
    } catch {
      return undefined;
    }
  }
}

const DISABLED_CONTEXT_SELECTOR: OstarOrdinaryContextSelector = Object.freeze({
  descriptor: Object.freeze({
    effective: 'deterministic-fake' as const,
    model: 'disabled',
  }),
  select: () =>
    Promise.resolve({
      selectedIds: Object.freeze([]),
      selector: Object.freeze({
        effective: 'deterministic-fake' as const,
        model: 'disabled',
        fallback: false,
      }),
    }),
});

function canonicalSelectionBase(
  library: ReturnType<CanonicalSabioLibraryPort['load']>,
): NonNullable<Parameters<PrepareAssistantContextUseCase['execute']>[0]['canonicalBase']> {
  return Object.freeze({
    id: 'semilla-sabio-canonical-base-v1' as const,
    releaseVersion: library.releaseVersion,
    contentHash: hash(library.base.map(({ content }) => content).join('\n\n')),
    documents: Object.freeze(
      library.base.map(({ id, version, contentHash, content }) =>
        Object.freeze({ id, version, contentHash, content }),
      ),
    ),
  });
}

function sabioOrganismBase(
  library: SabioOrganismLibrary,
): NonNullable<Parameters<PrepareAssistantContextUseCase['execute']>[0]['canonicalBase']> {
  const documents = Object.freeze([
    ...library.permanent.map(({ id, version, contentHash, content }) =>
      Object.freeze({ id, version, contentHash, content, role: 'permanent' as const }),
    ),
    ...library.narrative.map(({ id, version, contentHash, content }) =>
      Object.freeze({ id, version, contentHash, content, role: 'narrative' as const }),
    ),
  ]);
  return Object.freeze({
    id: 'semilla-sabio-organism-v1' as const,
    releaseVersion: library.releaseVersion,
    contentHash: hash(
      documents.map(({ role, version, content }) => `${role}:${version}\n${content}`).join('\n\n'),
    ),
    documents,
  });
}

function canonicalDocuments(
  library: ReturnType<CanonicalSabioLibraryPort['load']>,
): readonly ApprovedGrimorioContextDocument[] {
  return Object.freeze(
    library.contextual.map((document) =>
      Object.freeze({
        id: document.id,
        title: document.title,
        aliases: document.aliases,
        tags: document.tags,
        semanticDescription: document.selectionDescription,
        releaseId: 'semilla-sabio-canonical-library',
        releaseVersion: library.releaseVersion,
        documentVersionId: document.version,
        mode: 'exact-fragment' as const,
        status: 'published' as const,
        version: 1,
        content: document.content,
        contentHash: document.contentHash,
        sourceProvenance: Object.freeze({
          kind: 'published-grimorio-document' as const,
          source: `${library.releaseVersion}:${document.version}`,
        }),
        availableFrom: new Date(0),
        trust: 'human-approved-exact-fragment' as const,
      }),
    ),
  );
}

function hash(value: string): string {
  return createHash('sha256').update(value, 'utf8').digest('hex');
}
