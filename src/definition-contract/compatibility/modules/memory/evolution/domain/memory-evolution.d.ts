export declare const memoryKinds: readonly [
  'personal_fact',
  'preference',
  'conversation_convention',
  'project_state',
  'episode',
  'symbol',
];
export type EvolutionMemoryKind = (typeof memoryKinds)[number];
export type MemoryEvolutionMode = 'off' | 'shadow' | 'candidate_write';
export interface MemoryScope {
  readonly ownerId: string;
  readonly grimorioId: string;
}
export interface MemoryEvidenceRef extends MemoryScope {
  readonly conversationId: string;
  readonly messageId: string;
  readonly role: 'user' | 'assistant';
  readonly observedAt: string;
}
export interface RelatedMemoryCandidate extends MemoryScope {
  readonly id: string;
  readonly kind: EvolutionMemoryKind;
  readonly status: 'candidate' | 'active';
  readonly claim: string;
  readonly temporalScope: 'bounded' | 'durable';
  readonly evidenceMessageIds: readonly string[];
  readonly firstObservedAt?: string;
  readonly lastObservedAt?: string;
  readonly independentOccurrenceCount: number;
}
export type RelatedMemoryActionHint =
  'create' | 'correct' | 'forget' | 'symbol_recurrence' | 'project_update' | 'unknown';
export interface RelatedMemorySelectionInput {
  readonly scope: MemoryScope;
  readonly currentMessageId: string;
  readonly currentText: string;
  readonly actionHint: RelatedMemoryActionHint;
  readonly kindHints: readonly EvolutionMemoryKind[];
  readonly now: string;
}
export interface RelatedMemorySelectionResult {
  readonly items: readonly RelatedMemoryCandidate[];
  readonly outcome: 'selected' | 'none' | 'ambiguous' | 'failed_open';
  readonly reasonCode: string;
  readonly consideredCount: number;
  readonly excludedCount: number;
  readonly consideredIds: readonly string[];
  readonly excluded: readonly {
    readonly id: string;
    readonly reasonCode: string;
  }[];
  readonly poolTruncated: boolean;
}
export interface MemoryEpisodeInput {
  readonly scope: MemoryScope;
  readonly messages: readonly {
    readonly id: string;
    readonly role: 'user' | 'assistant';
    readonly content: string;
    readonly observedAt: string;
  }[];
  readonly evidence: readonly MemoryEvidenceRef[];
  readonly relatedCandidates: readonly RelatedMemoryCandidate[];
  readonly estimatedInputTokens: number;
}
export type MemoryProposalAction =
  'ignore' | 'observe' | 'create_candidate' | 'correct_existing' | 'forget_existing';
export interface MemoryProposal {
  readonly proposalId: string;
  readonly scope: MemoryScope;
  readonly action: MemoryProposalAction;
  readonly kind?: EvolutionMemoryKind;
  readonly claim?: string;
  readonly subject?: 'user' | 'project' | 'conversation' | 'shared_symbol';
  readonly evidence: readonly MemoryEvidenceRef[];
  readonly relatedMemoryIds: readonly string[];
  readonly explicitness: 'explicit_request' | 'explicit_statement' | 'repeated' | 'inferred';
  readonly futureUtility: 'low' | 'medium' | 'high';
  readonly temporalScope: 'transient' | 'bounded' | 'durable' | 'unknown';
  readonly sensitivity: 'normal' | 'sensitive' | 'highly_sensitive' | 'secret';
  readonly rationaleCode: string;
}
export interface MemoryCuratorResult {
  readonly outcome: 'completed' | 'refused' | 'truncated' | 'invalid';
  readonly abstentionReason?: string;
  readonly proposals: readonly MemoryProposal[];
  readonly runtimeMetadata?: MemoryCuratorRuntimeMetadata;
}
export interface MemoryCuratorRuntimeMetadata {
  readonly providerOutcome: 'completed' | 'refused' | 'truncated' | 'invalid' | 'error';
  readonly schemaOutcome: 'valid' | 'invalid' | 'not_available';
  readonly latencyMs: number;
  readonly inputTokens: number | null;
  readonly outputTokens: number | null;
  readonly cachedInputTokens?: number;
  readonly cacheWriteTokens?: number;
  readonly reasoningTokens?: number;
  readonly serviceTier?: string;
  readonly model?: string;
  readonly errorCategory?: string;
}
export type ValidatedMemoryDecision =
  | {
      readonly type: 'candidate_plan';
      readonly candidate: EvolutionMemoryCandidate;
    }
  | {
      readonly type: 'correction_plan';
      readonly targetMemoryId: string;
      readonly replacement: EvolutionMemoryCandidate;
    }
  | {
      readonly type: 'exact_forget_plan';
      readonly targetMemoryId: string;
    }
  | {
      readonly type: 'abstention';
      readonly reasonCode: string;
    }
  | {
      readonly type: 'rejection';
      readonly reasonCode: string;
    };
export interface EvolutionMemoryCandidate extends MemoryScope {
  readonly id: string;
  readonly idempotencyKey: string;
  readonly sourceMessageId: string;
  readonly promptVersion: string;
  readonly kind: EvolutionMemoryKind;
  readonly status: 'candidate' | 'active' | 'superseded' | 'stale' | 'deleted';
  readonly claim: string;
  readonly subject: string;
  readonly evidence: readonly MemoryEvidenceRef[];
  readonly explicitness: 'explicit_request' | 'explicit_statement' | 'repeated';
  readonly temporalScope: 'bounded' | 'durable';
  readonly sensitivity: 'normal' | 'sensitive' | 'highly_sensitive';
  readonly validFrom: Date;
  readonly expiresAt?: Date;
  readonly supersedesMemoryId?: string;
  readonly supersededByMemoryId?: string;
  readonly version: number;
  readonly createdAt: Date;
  readonly updatedAt: Date;
  readonly livingMemory?: LivingMemoryCandidateMetadata;
}
export interface LivingMemoryCandidateMetadata {
  readonly schemaVersion: 1;
  readonly disposition: 'candidate' | 'observed' | 'confirmed';
  readonly originalKind:
    'fact' | 'relationship' | 'preference' | 'project' | 'episode' | 'symbol' | 'temporary_state';
  readonly authority: 'explicitly_confirmed' | 'user_narrated';
  readonly activationEligible: boolean;
  readonly salienceSignals: readonly string[];
  readonly facets: readonly {
    readonly kind:
      | 'event'
      | 'participant'
      | 'emotion'
      | 'meaning'
      | 'time'
      | 'place'
      | 'decision'
      | 'relation'
      | 'interpretation';
    readonly content: string;
    readonly attribution: 'user_stated' | 'user_confirmed' | 'assistant_hypothesis';
    readonly evidenceMessageIds: readonly string[];
  }[];
}
export type MemoryPlanExecutionResult =
  | {
      readonly outcome: 'created';
      readonly memoryId: string;
    }
  | {
      readonly outcome: 'already_applied';
      readonly memoryId?: string;
    }
  | {
      readonly outcome: 'corrected';
      readonly supersededMemoryId: string;
      readonly replacementMemoryId: string;
    }
  | {
      readonly outcome: 'forgotten';
      readonly memoryId: string;
    }
  | {
      readonly outcome: 'not_executable';
      readonly reason: string;
    }
  | {
      readonly outcome: 'conflict';
      readonly reason: string;
    }
  | {
      readonly outcome: 'no_write';
      readonly reason: string;
    };
