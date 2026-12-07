import type { MemoryEvolutionMode } from '../domain/memory-evolution';

export function assertMemoryEvolutionRuntimeSafety(input: {
  readonly mode: MemoryEvolutionMode;
  readonly curator: 'fake' | 'provider';
  readonly syntheticTest: boolean;
}): void {
  if (input.mode === 'candidate_write' && input.curator === 'fake' && !input.syntheticTest)
    throw new Error(
      'Invalid memory evolution runtime: candidate_write requires a non-fake curator',
    );
}
