export declare const LIVING_MEMORY_SCHEMA_VERSION: 1;
export declare const livingMemoryKinds: readonly [
  'fact',
  'relationship',
  'preference',
  'project',
  'episode',
  'symbol',
  'temporary_state',
];
export type LivingMemoryKind = (typeof livingMemoryKinds)[number];
export declare const livingMemoryFacetKinds: readonly [
  'event',
  'participant',
  'emotion',
  'meaning',
  'time',
  'place',
  'decision',
  'relation',
  'interpretation',
];
export type LivingMemoryFacetKind = (typeof livingMemoryFacetKinds)[number];
export type LivingMemoryAttribution = 'user_stated' | 'user_confirmed' | 'assistant_hypothesis';
export type LivingMemoryAuthority = 'explicitly_confirmed' | 'user_narrated';
export type LivingMemoryDisposition =
  'ignore' | 'candidate' | 'observed' | 'confirmed' | 'route_to_lineage';
export type LivingMemoryTemporalScope = 'transient' | 'bounded' | 'durable' | 'unknown';
export type LivingMemorySensitivity = 'normal' | 'sensitive' | 'highly_sensitive' | 'secret';
export interface LivingMemoryEvidenceRef {
  readonly ownerId: string;
  readonly grimorioId: string;
  readonly conversationId: string;
  readonly messageId: string;
  readonly role: 'user' | 'assistant';
  readonly observedAt: string;
}
export interface LivingMemoryFacet {
  readonly kind: LivingMemoryFacetKind;
  readonly content: string;
  readonly attribution: LivingMemoryAttribution;
  readonly evidenceMessageIds: readonly string[];
}
export interface LivingMemoryCandidate {
  readonly schemaVersion: typeof LIVING_MEMORY_SCHEMA_VERSION;
  readonly ownerId: string;
  readonly grimorioId: string;
  readonly kind: LivingMemoryKind;
  readonly narrative: string;
  readonly authority: LivingMemoryAuthority;
  readonly temporalScope: LivingMemoryTemporalScope;
  readonly sensitivity: LivingMemorySensitivity;
  readonly salienceSignals: readonly string[];
  readonly evidence: readonly LivingMemoryEvidenceRef[];
  readonly facets: readonly LivingMemoryFacet[];
  readonly expiresAt?: string;
}
export interface LivingMemoryAssessment {
  readonly disposition: LivingMemoryDisposition;
  readonly reasonCodes: readonly string[];
  readonly candidate?: LivingMemoryCandidate;
}
export declare const livingMemoryValidationReasons: readonly [
  'candidate_not_allowed_for_disposition',
  'candidate_required_for_disposition',
  'invalid_reason_codes',
  'invalid_scope',
  'invalid_candidate_metadata',
  'invalid_narrative',
  'invalid_evidence',
  'evidence_scope_mismatch',
  'user_evidence_required',
  'invalid_facets',
  'facet_evidence_outside_episode',
  'episode_event_required',
  'confirmed_requires_explicit_authority',
  'observed_requires_user_narration',
  'assistant_hypothesis_requires_review',
  'assistant_hypothesis_must_be_interpretation',
  'secret_not_persistable',
  'active_temporal_scope_invalid',
  'bounded_expiration_required',
  'user_attribution_requires_user_evidence',
];
export type LivingMemoryValidationReason = (typeof livingMemoryValidationReasons)[number];
export type LivingMemoryValidationResult =
  | {
      readonly valid: true;
    }
  | {
      readonly valid: false;
      readonly reasons: readonly LivingMemoryValidationReason[];
    };
export declare function validateLivingMemoryAssessment(
  assessment: LivingMemoryAssessment,
): LivingMemoryValidationResult;
