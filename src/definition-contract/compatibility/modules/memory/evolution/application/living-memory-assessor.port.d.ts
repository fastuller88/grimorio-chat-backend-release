import type {
  LivingMemoryAttribution,
  LivingMemoryAuthority,
  LivingMemoryDisposition,
  LivingMemoryFacetKind,
  LivingMemoryKind,
  LivingMemorySensitivity,
  LivingMemoryTemporalScope,
} from '../domain/living-memory';
export declare const LIVING_MEMORY_ASSESSOR: unique symbol;
export declare const LIVING_MEMORY_MICROEPISODE_SCHEMA_VERSION: number;
export type LivingMemoryEvidenceLabel = `t${number}`;
export interface LivingMemoryAssessorMessage {
  readonly label: LivingMemoryEvidenceLabel;
  readonly role: 'user' | 'assistant';
  readonly content: string;
  readonly observedAt: string;
}
export interface LivingMemoryAssessorInput {
  readonly schemaVersion: typeof LIVING_MEMORY_MICROEPISODE_SCHEMA_VERSION;
  readonly messages: readonly LivingMemoryAssessorMessage[];
}
export interface LivingMemoryAssessorFacet {
  readonly kind: LivingMemoryFacetKind;
  readonly content: string;
  readonly attribution: LivingMemoryAttribution;
  readonly evidenceLabels: readonly LivingMemoryEvidenceLabel[];
}
export interface LivingMemoryAssessorCandidate {
  readonly kind: LivingMemoryKind;
  readonly narrative: string;
  readonly authority: LivingMemoryAuthority;
  readonly temporalScope: LivingMemoryTemporalScope;
  readonly sensitivity: LivingMemorySensitivity;
  readonly salienceSignals: readonly string[];
  readonly evidenceLabels: readonly LivingMemoryEvidenceLabel[];
  readonly facets: readonly LivingMemoryAssessorFacet[];
  readonly expiresAt?: string;
}
export interface LivingMemoryAssessorResult {
  readonly disposition: LivingMemoryDisposition;
  readonly reasonCodes: readonly string[];
  readonly candidate?: LivingMemoryAssessorCandidate;
}
export interface LivingMemoryAssessorRuntimeMetadata {
  readonly providerOutcome: 'completed' | 'refused' | 'truncated' | 'invalid' | 'error';
  readonly schemaOutcome: 'valid' | 'invalid' | 'not_available';
  readonly latencyMs: number;
  readonly inputTokens: number | null;
  readonly outputTokens: number | null;
  readonly cachedInputTokens: number;
  readonly reasoningTokens: number;
  readonly model?: string;
  readonly serviceTier?: string;
  readonly errorCategory?: string;
}
export type LivingMemoryAssessorExecutionResult =
  | {
      readonly outcome: 'completed';
      readonly assessment: LivingMemoryAssessorResult;
      readonly runtimeMetadata: LivingMemoryAssessorRuntimeMetadata;
    }
  | {
      readonly outcome: 'refused' | 'truncated' | 'invalid';
      readonly runtimeMetadata: LivingMemoryAssessorRuntimeMetadata;
    };
export interface LivingMemoryAssessorPort {
  assess(input: LivingMemoryAssessorInput): Promise<LivingMemoryAssessorExecutionResult>;
}
