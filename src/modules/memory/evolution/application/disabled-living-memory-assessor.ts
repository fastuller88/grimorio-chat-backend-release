import type {
  LivingMemoryAssessorExecutionResult,
  LivingMemoryAssessorInput,
  LivingMemoryAssessorPort,
} from './living-memory-assessor.port';

export class DisabledLivingMemoryAssessor implements LivingMemoryAssessorPort {
  assess(input: LivingMemoryAssessorInput): Promise<LivingMemoryAssessorExecutionResult> {
    void input;
    return Promise.resolve({
      outcome: 'invalid',
      runtimeMetadata: {
        providerOutcome: 'invalid',
        schemaOutcome: 'not_available',
        latencyMs: 0,
        inputTokens: null,
        outputTokens: null,
        cachedInputTokens: 0,
        reasoningTokens: 0,
        errorCategory: 'assessor_disabled',
      },
    });
  }
}
