import type {
  OstarContextCommand,
  OstarContextRoute,
  OstarGenerationGateReason,
  OstarPreparedSourceTurn,
} from './ostar-context-contracts';
export interface OstarLocalResolution {
  readonly turns: readonly OstarPreparedSourceTurn[];
  readonly reasons: readonly OstarGenerationGateReason[];
}
export declare function resolveOstarLocalReferences(
  command: OstarContextCommand,
  route: OstarContextRoute,
): OstarLocalResolution;
export declare function validateOstarSourceTurns(
  turns: readonly OstarPreparedSourceTurn[],
): readonly OstarGenerationGateReason[];
