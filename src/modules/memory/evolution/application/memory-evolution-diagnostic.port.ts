import type {
  EvolutionMemoryKind,
  MemoryProposal,
  MemoryCuratorRuntimeMetadata,
} from '../domain/memory-evolution';

export const MEMORY_EVOLUTION_DIAGNOSTIC = Symbol('MEMORY_EVOLUTION_DIAGNOSTIC');

export interface MemoryEvolutionDiagnosticEvent {
  readonly timestamp: string;
  readonly promptVersion: string;
  readonly promptHash: string;
  readonly schemaHash: string;
  readonly model: 'gpt-5.6-luna';
  readonly reasoningEffort: 'low';
  readonly textVerbosity: 'low';
  readonly maximumOutputTokens: 400;
  readonly store: false;
  readonly messageHash: string;
  readonly scopeHash: string;
  readonly gateOutcome: string;
  readonly relatedCandidateCount: number;
  readonly relationLevels: readonly string[];
  readonly provider: MemoryCuratorRuntimeMetadata;
  readonly backendOutcome: string;
  readonly planType?: string;
  readonly memoryKind?: EvolutionMemoryKind;
  readonly explicitness?: MemoryProposal['explicitness'];
  readonly temporalScope?: MemoryProposal['temporalScope'];
  readonly sensitivity?: MemoryProposal['sensitivity'];
  readonly writeApplied: false;
}

export interface MemoryEvolutionDiagnosticPort {
  record(event: MemoryEvolutionDiagnosticEvent): void;
}

export class NoopMemoryEvolutionDiagnostic implements MemoryEvolutionDiagnosticPort {
  record(event: MemoryEvolutionDiagnosticEvent): void {
    void event;
  }
}
