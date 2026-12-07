import type { MemoryContextRecord } from '../../memory/application/memory-context-query.port';
import type { OstarTransitionSignal } from '../../inference/application/ostar/ostar-context-contracts';
export declare const OSTAR_MEMORY_INTENT_DIAGNOSTIC_REASONS: readonly [
  'explicit_memory_save_detected',
  'explicit_memory_confirmation_detected',
  'explicit_memory_correction_detected',
  'explicit_memory_deletion_detected',
  'no_explicit_memory_intent',
  'ambiguous_memory_intent',
  'target_not_found',
  'multiple_targets_found',
  'invalid_proposal_content',
  'transition_derived',
  'transition_not_derived',
];
export type OstarMemoryIntentDiagnosticReason =
  (typeof OSTAR_MEMORY_INTENT_DIAGNOSTIC_REASONS)[number];
export interface OstarMemoryIntentDiagnostics {
  readonly reasons: readonly OstarMemoryIntentDiagnosticReason[];
  readonly candidateCount: number;
}
export interface DeriveOstarMemoryTransitionResult {
  readonly transition?: OstarTransitionSignal;
  readonly diagnostics: OstarMemoryIntentDiagnostics;
}
export type OstarMemoryTransitionCandidate = Pick<
  MemoryContextRecord,
  'id' | 'status' | 'content' | 'version'
>;
export declare function requiresOstarMemoryTransitionCandidates(currentMessage: string): boolean;
export declare function deriveOstarMemoryTransition(input: {
  readonly currentMessage: {
    readonly id: string;
    readonly content: string;
  };
  readonly candidates: readonly OstarMemoryTransitionCandidate[];
  readonly asOf: Date;
}): DeriveOstarMemoryTransitionResult;
