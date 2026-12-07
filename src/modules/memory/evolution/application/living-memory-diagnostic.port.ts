import type {
  LivingMemoryAssessorRuntimeMetadata,
  LivingMemoryAssessorResult,
} from './living-memory-assessor.port';

export const LIVING_MEMORY_DIAGNOSTIC = Symbol('LIVING_MEMORY_DIAGNOSTIC');

export type LivingMemoryWriteDiagnosticReason =
  | 'candidate_write_disabled'
  | 'living_memory_assessment_invalid'
  | 'living_memory_disposition_not_persistable'
  | 'living_memory_retention_not_persistable'
  | 'living_memory_expiration_required'
  | 'write_scope_not_eligible'
  | 'candidate_idempotency_conflict'
  | 'unclassified_write_rejection';

export interface LivingMemoryDiagnosticEvent {
  readonly timestamp: string;
  readonly contractVersion: string;
  readonly instructionsHash: string;
  readonly schemaHash: string;
  readonly model: string;
  readonly store: false;
  readonly messageHash: string;
  readonly scopeHash: string;
  readonly microepisodeTurnCount: number;
  readonly microepisodeEstimatedTokens: number;
  readonly provider: LivingMemoryAssessorRuntimeMetadata;
  readonly backendOutcome: string;
  readonly writeReason?: LivingMemoryWriteDiagnosticReason;
  readonly disposition?: LivingMemoryAssessorResult['disposition'];
  readonly candidateKind?: NonNullable<LivingMemoryAssessorResult['candidate']>['kind'];
  readonly facetCount?: number;
  readonly writeApplied: boolean;
}

export interface LivingMemoryDiagnosticPort {
  record(event: LivingMemoryDiagnosticEvent): void;
}

export class NoopLivingMemoryDiagnostic implements LivingMemoryDiagnosticPort {
  record(event: LivingMemoryDiagnosticEvent): void {
    void event;
  }
}
