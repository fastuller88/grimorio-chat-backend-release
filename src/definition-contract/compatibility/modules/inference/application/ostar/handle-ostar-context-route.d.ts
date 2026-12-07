import type {
  OstarContextCommand,
  OstarContextLayer,
  OstarContextRecord,
  OstarContextRoute,
  OstarGenerationGateReason,
  OstarOrdinaryContextSelector,
  OstarOrdinarySelectorResult,
  OstarPendingContextEvent,
  OstarSelectorLimits,
  OstarSelectionDiagnosticReason,
} from './ostar-context-contracts';
export declare class StaticOstarOrdinaryContextSelector implements OstarOrdinaryContextSelector {
  private readonly selections;
  readonly descriptor: Readonly<{
    effective: 'deterministic-fake';
    model: string;
  }>;
  constructor(selections: Readonly<Record<string, readonly string[]>>);
  select(
    input: Parameters<OstarOrdinaryContextSelector['select']>[0],
  ): Promise<OstarOrdinarySelectorResult>;
}
export interface OstarRouteHandlerResult {
  readonly selected: readonly OstarContextRecord[];
  readonly sharedWorldPalette: readonly OstarContextRecord[];
  readonly pendingEvents: readonly OstarPendingContextEvent[];
  readonly selectorCalled: boolean;
  readonly selectorEffective: 'openai' | 'deterministic-fake';
  readonly selectorModel: string;
  readonly selectorFallback: boolean;
  readonly reasons: readonly OstarGenerationGateReason[];
  readonly selectionDecisions: readonly {
    readonly id?: string;
    readonly layer?: OstarContextLayer;
    readonly reason: OstarSelectionDiagnosticReason;
  }[];
  readonly researchQuery?: string;
}
export declare function handleOstarContextRoute(
  command: OstarContextCommand,
  route: OstarContextRoute,
  eligible: readonly OstarContextRecord[],
  selector: OstarOrdinaryContextSelector,
): Promise<OstarRouteHandlerResult>;
export declare function validateOstarSelectedRecords(
  records: readonly OstarContextRecord[],
  limits: OstarSelectorLimits,
  route: OstarContextRoute,
): readonly OstarGenerationGateReason[];
