import type { MemoryEvolutionPlanExecutorPort } from './memory-evolution-plan-executor.port';
import type {
  MemoryPlanExecutionResult,
  ValidatedMemoryDecision,
} from '../domain/memory-evolution';

export class NoopMemoryEvolutionPlanExecutor implements MemoryEvolutionPlanExecutorPort {
  execute(input: {
    readonly ownerId: string;
    readonly grimorioId: string;
    readonly sourceMessageId: string;
    readonly decision: ValidatedMemoryDecision;
    readonly observedAt: Date;
  }): Promise<MemoryPlanExecutionResult> {
    void input;
    return Promise.resolve({ outcome: 'no_write', reason: 'shadow_mode' });
  }
}
