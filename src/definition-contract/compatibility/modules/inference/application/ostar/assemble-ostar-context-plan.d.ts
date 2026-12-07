import type {
  OstarContextCommand,
  OstarContextLayer,
  OstarContextPlan,
  OstarContextRecord,
  OstarContextRoute,
  OstarExclusionReason,
  OstarGenerationGateReason,
  OstarPreparedSourceTurn,
  OstarSelectionDiagnosticReason,
} from './ostar-context-contracts';
import type { OstarRouteHandlerResult } from './handle-ostar-context-route';
export interface AssembleOstarContextPlanInput {
  readonly command: OstarContextCommand;
  readonly route: OstarContextRoute;
  readonly eligible: readonly OstarContextRecord[];
  readonly filteredExcluded: readonly {
    readonly id: string;
    readonly reason: OstarExclusionReason;
  }[];
  readonly filteredSelectionDecisions: readonly {
    readonly id: string;
    readonly layer: OstarContextLayer;
    readonly reason: OstarSelectionDiagnosticReason;
  }[];
  readonly sourceTurns: readonly OstarPreparedSourceTurn[];
  readonly handler: OstarRouteHandlerResult;
  readonly gateReasons: readonly OstarGenerationGateReason[];
}
export declare function assembleOstarContextPlan(
  input: AssembleOstarContextPlanInput,
): OstarContextPlan;
export declare function serializeOstarContextPlan(plan: OstarContextPlan): string;
