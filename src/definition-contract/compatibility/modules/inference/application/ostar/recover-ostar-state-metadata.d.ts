import type {
  OstarContextCommand,
  OstarContextLayer,
  OstarContextRecord,
  OstarExclusionReason,
  OstarSelectionDiagnosticReason,
} from './ostar-context-contracts';
interface OstarMetadataRecoveryResult {
  readonly candidates: readonly OstarContextRecord[];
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
export declare function recoverOstarStateMetadata(
  command: OstarContextCommand,
  candidates: readonly OstarContextRecord[],
): OstarMetadataRecoveryResult;
export {};
