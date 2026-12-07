import {
  priceLivingMemoryAssessorUsage,
  reserveLivingMemoryAssessorCost,
} from './living-memory-assessor-rate-card';

describe('living memory assessor rate card', () => {
  it('prices the official GPT-5.4 nano standard and cached token rates', () => {
    expect(
      priceLivingMemoryAssessorUsage({
        model: 'gpt-5.4-nano-2026-03-17',
        serviceTier: 'default',
        inputTokens: 1_000_000,
        cachedInputTokens: 500_000,
        outputTokens: 1_000_000,
        reasoningTokens: 100_000,
      }),
    ).toBe(1_360_000);
    expect(reserveLivingMemoryAssessorCost(2_000, 1_600)).toBe(2_400);
  });

  it('fails closed for unknown pricing dimensions or invalid token accounting', () => {
    expect(
      priceLivingMemoryAssessorUsage({
        model: 'gpt-5.4-mini',
        serviceTier: 'default',
        inputTokens: 10,
        cachedInputTokens: 0,
        outputTokens: 10,
        reasoningTokens: 0,
      }),
    ).toBeNull();
    expect(
      priceLivingMemoryAssessorUsage({
        model: 'gpt-5.4-nano',
        serviceTier: 'priority',
        inputTokens: 10,
        cachedInputTokens: 0,
        outputTokens: 10,
        reasoningTokens: 0,
      }),
    ).toBeNull();
    expect(
      priceLivingMemoryAssessorUsage({
        model: 'gpt-5.4-nano',
        serviceTier: 'default',
        inputTokens: 10,
        cachedInputTokens: 11,
        outputTokens: 10,
        reasoningTokens: 0,
      }),
    ).toBeNull();
  });
});
