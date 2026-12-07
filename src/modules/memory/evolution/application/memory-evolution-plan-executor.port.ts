import type {
  MemoryPlanExecutionResult,
  ValidatedMemoryDecision,
} from '../domain/memory-evolution';

export const MEMORY_EVOLUTION_PLAN_EXECUTOR = Symbol('MEMORY_EVOLUTION_PLAN_EXECUTOR');

export interface MemoryEvolutionPlanExecutorPort {
  execute(input: {
    readonly ownerId: string;
    readonly grimorioId: string;
    readonly sourceMessageId: string;
    readonly decision: ValidatedMemoryDecision;
    readonly observedAt: Date;
  }): Promise<MemoryPlanExecutionResult>;
}
