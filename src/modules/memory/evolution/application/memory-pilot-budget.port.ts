import type { MemoryScope } from '../domain/memory-evolution';

export const MEMORY_PILOT_BUDGET = Symbol('MEMORY_PILOT_BUDGET');

export interface MemoryPilotBudgetLimits {
  readonly requests: number;
  readonly inputTokens: number;
  readonly outputTokens: number;
  readonly costMicrounits: number;
}

export type MemoryPilotBudgetReservation =
  | { readonly outcome: 'reserved' | 'already_reserved'; readonly reservationId: string }
  | {
      readonly outcome: 'denied';
      readonly code:
        | 'request_limit'
        | 'input_limit'
        | 'output_limit'
        | 'cost_limit'
        | 'pricing_unavailable'
        | 'repository_unavailable';
    };

export interface MemoryPilotBudgetPort {
  reserve(input: {
    scope: MemoryScope;
    attemptKey: string;
    now: Date;
    estimatedInputTokens: number;
    maximumOutputTokens: number;
    estimatedCostMicrounits: number | null;
    limits: MemoryPilotBudgetLimits;
  }): Promise<MemoryPilotBudgetReservation>;
  reconcile(input: {
    reservationId: string;
    inputTokens: number;
    outputTokens: number;
    actualCostMicrounits: number | null;
    reconciledAt: Date;
  }): Promise<boolean>;
  deleteOwned(ownerId: string, grimorioId?: string): Promise<number>;
}
