import type {
  OstarContextCommand,
  OstarContextLayer,
  OstarContextRecord,
  OstarExclusionReason,
  OstarSelectionDiagnosticReason,
} from './ostar-context-contracts';
export interface OstarFilteredContextCandidates {
  readonly eligible: readonly OstarContextRecord[];
  readonly excluded: readonly {
    readonly id: string;
    readonly reason: OstarExclusionReason;
  }[];
  readonly selectionDecisions: readonly {
    readonly id: string;
    readonly layer: OstarContextLayer;
    readonly reason: OstarSelectionDiagnosticReason;
  }[];
}
export declare function filterOstarContextCandidates(
  command: OstarContextCommand,
): OstarFilteredContextCandidates;
export declare function compareOstarExclusion(
  left: {
    readonly id: string;
    readonly reason: string;
  },
  right: {
    readonly id: string;
    readonly reason: string;
  },
): number;
