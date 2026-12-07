import type { ContinuityNoteContext } from '../continuity-note-context';
export declare const OSTAR_CONTEXT_ROUTES: readonly [
  'self-contained',
  'ordinary-remote-selection',
  'repair',
  'memory-transition',
  'shared-world-invitation',
  'explicit-document',
  'external-research',
];
export type OstarContextRoute = (typeof OSTAR_CONTEXT_ROUTES)[number];
export declare const OSTAR_CONTEXT_LAYERS: readonly [
  'state',
  'memory',
  'relational_pact',
  'shared_world',
  'document',
  'reference',
];
export type OstarContextLayer = (typeof OSTAR_CONTEXT_LAYERS)[number];
export declare const OSTAR_CONTEXT_RECORD_STATUSES: readonly [
  'candidate',
  'meaning_supported',
  'confirmed',
  'superseded',
  'corrected',
  'deleted',
  'inactive',
];
export type OstarContextRecordStatus = (typeof OSTAR_CONTEXT_RECORD_STATUSES)[number];
export type OstarDocumentTrust =
  'human-approved-distillation' | 'human-approved-exact-fragment' | 'unreviewed';
export type OstarSourceTurnPurpose =
  'local_reference' | 'chapter_bridge' | 'repair_source' | 'repair_target' | 'referent';
export type OstarPendingEventType =
  | 'memory_candidate_created'
  | 'memory_confirmed_created'
  | 'symbol_confirmed'
  | 'symbol_corrected'
  | 'symbol_deleted';
export type OstarExclusionReason =
  | 'owner_mismatch'
  | 'relationship_mismatch'
  | 'future_record'
  | 'expired_record'
  | 'terminal_status'
  | 'not_latest_lineage_version'
  | 'created_by_current_turn'
  | 'document_not_human_approved'
  | 'outside_routed_layers'
  | 'ineligible_before_selector'
  | 'duplicate_of_identity'
  | 'duplicate_of_policy'
  | 'intent_mismatch'
  | 'weak_shared_reference'
  | 'domain_mismatch'
  | 'excluded_unknown_provenance'
  | 'not_selected';
export type OstarSelectionDiagnosticReason =
  | 'ineligible_before_selector'
  | 'selector_abstained'
  | 'duplicate_of_identity'
  | 'duplicate_of_policy'
  | 'intent_mismatch'
  | 'weak_shared_reference'
  | 'domain_mismatch'
  | 'metadata_recovered_from_adjacent_turn'
  | 'unresolved_source_role'
  | 'unresolved_semantic_type'
  | 'excluded_unknown_provenance'
  | 'selected_materially_relevant';
export declare const OSTAR_RESPONSE_MODES: readonly [
  'identity_presence',
  'shared_project_construction',
  'ordinary',
];
export type OstarResponseMode = (typeof OSTAR_RESPONSE_MODES)[number];
export type OstarGenerationGateReason =
  | 'external_research_required'
  | 'current_message_occurrence_invalid'
  | 'source_turn_missing'
  | 'source_turn_chronology_invalid'
  | 'required_coverage_missing'
  | 'selector_unknown_id'
  | 'selector_duplicate_id'
  | 'selector_layer_not_allowed'
  | 'selector_over_limit'
  | 'selector_token_budget_exceeded'
  | 'shared_world_limit_exceeded'
  | 'unapproved_document_selected';
export interface OstarCurrentTurn {
  readonly id: string;
  readonly content: string;
  readonly hasImage?: boolean;
  readonly createdAt: string;
}
export interface OstarSourceTurnCandidate {
  readonly id: string;
  readonly role: 'user' | 'assistant';
  readonly content: string;
  readonly createdAt: string;
}
export interface OstarLocalReference {
  readonly turnId: string;
  readonly purpose: OstarSourceTurnPurpose;
}
export interface OstarContextRecord {
  readonly id: string;
  readonly ownerId: string;
  readonly relationshipId: string;
  readonly layer: OstarContextLayer;
  readonly status: OstarContextRecordStatus;
  readonly availableFrom: string;
  readonly validUntil?: string;
  readonly lineageId: string;
  readonly version: number;
  readonly createdByTurnId?: string;
  readonly sourceIds: readonly string[];
  readonly content: string;
  readonly estimatedTokens: number;
  readonly documentTrust?: OstarDocumentTrust;
  readonly title?: string;
  readonly aliases?: readonly string[];
  readonly tags?: readonly string[];
  readonly semanticDescription?: string;
  readonly sourceRole?: 'user' | 'assistant' | 'application';
  readonly metadataProvenance?: 'recovered_from_adjacent_turn';
  readonly semanticType?:
    | 'conversation_turn'
    | 'assistant_self_description'
    | 'identity'
    | 'policy'
    | 'memory'
    | 'project_foundation'
    | 'reference';
}
export interface OstarTransitionSignal {
  readonly type: OstarPendingEventType;
  readonly targetRecordId: string;
  readonly fixedContextIds?: readonly string[];
  readonly payload?: Readonly<Record<string, string | number | boolean | null>>;
}
export interface OstarRepairSignal {
  readonly knownProblem: string;
  readonly localReferences: readonly OstarLocalReference[];
}
export interface OstarSharedWorldInvitationSignal {
  readonly pactId: string;
  readonly anchorIds: readonly string[];
}
export interface OstarExplicitDocumentSignal {
  readonly mode: 'distillation' | 'exact-fragment';
  readonly recordId: string;
}
export interface OstarExternalResearchSignal {
  readonly query: string;
  readonly fixedContextIds?: readonly string[];
}
export interface OstarContextSignals {
  readonly selfContained?: boolean;
  readonly repair?: OstarRepairSignal;
  readonly transition?: OstarTransitionSignal;
  readonly sharedWorldInvitation?: OstarSharedWorldInvitationSignal;
  readonly explicitDocument?: OstarExplicitDocumentSignal;
  readonly externalResearch?: OstarExternalResearchSignal;
  readonly localReferences?: readonly OstarLocalReference[];
  readonly fixedContextIds?: readonly string[];
}
export interface OstarSelectorLimits {
  readonly allowedLayers: readonly OstarContextLayer[];
  readonly requiredLayers?: readonly OstarContextLayer[];
  readonly maxSelected: number;
  readonly maxEstimatedTokens: number;
  readonly maxSelectedByLayer?: Readonly<Partial<Record<OstarContextLayer, number>>>;
}
export interface OstarContextCommand {
  readonly id: string;
  readonly ownerId: string;
  readonly relationshipId: string;
  readonly asOf: string;
  readonly currentTurn: OstarCurrentTurn;
  readonly adjacentTurns: readonly OstarSourceTurnCandidate[];
  readonly candidates: readonly OstarContextRecord[];
  readonly signals: OstarContextSignals;
  readonly selectorLimits: OstarSelectorLimits;
  readonly continuityNote?: ContinuityNoteContext;
  readonly canonicalBase?: OstarCanonicalBase;
}
export interface OstarCanonicalBase {
  readonly id: 'semilla-sabio-canonical-base-v1' | 'semilla-sabio-organism-v1';
  readonly releaseVersion: string;
  readonly contentHash: string;
  readonly documents: readonly {
    readonly id: string;
    readonly version: string;
    readonly contentHash: string;
    readonly content: string;
    readonly role?: 'permanent' | 'narrative';
  }[];
}
export interface OstarOrdinarySelectorInput {
  readonly commandId: string;
  readonly route: 'ordinary-remote-selection';
  readonly currentUserMessage: string;
  readonly recentConversation?: readonly {
    readonly role: 'user' | 'assistant';
    readonly content: string;
  }[];
  readonly candidates: readonly OstarContextRecord[];
  readonly limits: OstarSelectorLimits;
}
export interface OstarOrdinarySelectorResult {
  readonly selectedIds: readonly string[];
  readonly validationReasons?: readonly OstarGenerationGateReason[];
  readonly selector?: {
    readonly effective: 'openai' | 'deterministic-fake';
    readonly model: string;
    readonly fallback: boolean;
  };
}
export interface OstarOrdinaryContextSelector {
  readonly descriptor: {
    readonly effective: 'openai' | 'deterministic-fake';
    readonly model: string;
  };
  select(input: OstarOrdinarySelectorInput): Promise<OstarOrdinarySelectorResult>;
}
export interface OstarPreparedSourceTurn {
  readonly id: string;
  readonly role: 'user' | 'assistant';
  readonly content: string;
  readonly createdAt: string;
  readonly purpose: OstarSourceTurnPurpose;
}
export interface OstarPreparedContextRecord {
  readonly id: string;
  readonly layer: OstarContextLayer;
  readonly status: 'candidate' | 'meaning_supported' | 'confirmed';
  readonly content: string;
  readonly sourceIds: readonly string[];
  readonly version: number;
  readonly documentTrust?: Exclude<OstarDocumentTrust, 'unreviewed'>;
}
export interface OstarPendingContextEvent {
  readonly id: string;
  readonly type: OstarPendingEventType;
  readonly ownerId: string;
  readonly relationshipId: string;
  readonly sourceTurnId: string;
  readonly targetRecordId: string;
  readonly applyAfter: 'response_completed';
  readonly payload: Readonly<Record<string, string | number | boolean | null>>;
}
export interface OstarGenerationGate {
  readonly status: 'open' | 'blocked';
  readonly reasons: readonly OstarGenerationGateReason[];
}
export interface OstarContextSelectionDiagnostics {
  readonly identity: {
    readonly id: 'grimorio-identity';
    readonly version: '1.0.1';
    readonly contentHash: string;
  };
  readonly policy: {
    readonly id:
      | 'minimal-conversation-policy'
      | 'semilla-sabio-canonical-base-v1'
      | 'semilla-sabio-organism-v1';
    readonly version: string;
    readonly contentHash: string;
  };
  readonly route: OstarContextRoute;
  readonly responseMode: OstarResponseMode;
  readonly selector: 'called' | 'skipped';
  readonly selectorEffective: 'openai' | 'deterministic-fake';
  readonly selectorCalled: boolean;
  readonly selectorModel: string;
  readonly fallbackUsed: boolean;
  readonly candidateCountByLayer: Readonly<Record<OstarContextLayer, number>>;
  readonly selectedCountByLayer: Readonly<Record<OstarContextLayer, number>>;
  readonly selectedIds: readonly string[];
  readonly excluded: readonly {
    readonly id: string;
    readonly reason: OstarExclusionReason;
  }[];
  readonly selectionDecisions: readonly {
    readonly id?: string;
    readonly layer?: OstarContextLayer;
    readonly reason: OstarSelectionDiagnosticReason;
  }[];
  readonly sourceTurns: readonly {
    readonly id: string;
    readonly purpose: OstarSourceTurnPurpose;
  }[];
  readonly estimatedTokensByLayer: Readonly<
    Record<OstarContextLayer | 'source_turns' | 'current_message' | 'total', number>
  >;
  readonly currentMessageOccurrenceCount: 1;
  readonly pendingEventTypes: readonly OstarPendingEventType[];
  readonly generationGateReasons: readonly OstarGenerationGateReason[];
  readonly invariantViolations: readonly OstarGenerationGateReason[];
}
export interface OstarContextPlan {
  readonly candidate: {
    readonly id: 'sabio-ostar-context-v1' | 'sabio-canonical-library-v1' | 'sabio-organism-v1';
    readonly status: 'experimental_not_active';
  };
  readonly policy: {
    readonly id:
      | 'minimal-conversation-policy'
      | 'semilla-sabio-canonical-base-v1'
      | 'semilla-sabio-organism-v1';
    readonly version: string;
    readonly contentHash: string;
    readonly content: string;
  };
  readonly identity: {
    readonly id: 'grimorio-identity';
    readonly version: '1.0.1';
    readonly contentHash: string;
    readonly provenance: 'human-approved-application-context';
    readonly content: string;
  };
  readonly commandId: string;
  readonly route: OstarContextRoute;
  readonly responseMode: OstarResponseMode;
  readonly asOf: string;
  readonly continuityNote?: ContinuityNoteContext;
  readonly canonicalBase?: OstarCanonicalBase;
  readonly sourceTurns: readonly OstarPreparedSourceTurn[];
  readonly activeState: readonly OstarPreparedContextRecord[];
  readonly memories: readonly OstarPreparedContextRecord[];
  readonly relationalPacts: readonly OstarPreparedContextRecord[];
  readonly sharedWorldPalette: {
    readonly usagePolicy: 'zero_or_one_unless_current_message_requires_more';
    readonly anchors: readonly OstarPreparedContextRecord[];
  };
  readonly documents: readonly OstarPreparedContextRecord[];
  readonly references: readonly OstarPreparedContextRecord[];
  readonly currentMessage: {
    readonly turnId: string;
    readonly role: 'user';
    readonly content: string;
    readonly hasImage?: boolean;
    readonly createdAt: string;
  };
  readonly pendingEvents: readonly OstarPendingContextEvent[];
  readonly researchRequirement?: {
    readonly query: string;
    readonly status: 'required';
  };
  readonly generationGate: OstarGenerationGate;
  readonly diagnostics: OstarContextSelectionDiagnostics;
  readonly planHash: string;
}
