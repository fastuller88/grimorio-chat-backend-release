export const LIVING_MEMORY_ASSESSOR_RATE_CARD = Object.freeze({
  id: 'gpt-5.4-nano-standard-2026-07-29',
  reviewedAt: '2026-07-29',
  models: ['gpt-5.4-nano', 'gpt-5.4-nano-2026-03-17'] as const,
  serviceTiers: ['default'] as const,
  microdollarsPerMillion: {
    uncachedInput: 200_000,
    cachedInputRead: 20_000,
    outputIncludingReasoning: 1_250_000,
  },
  sources: ['https://developers.openai.com/api/docs/models/gpt-5.4-nano'],
});

export interface LivingMemoryAssessorBillableUsage {
  readonly model: string;
  readonly serviceTier: string;
  readonly inputTokens: number;
  readonly cachedInputTokens: number;
  readonly outputTokens: number;
  readonly reasoningTokens: number;
}

export function priceLivingMemoryAssessorUsage(
  usage: LivingMemoryAssessorBillableUsage,
): number | null {
  if (
    !LIVING_MEMORY_ASSESSOR_RATE_CARD.models.some((model) => model === usage.model) ||
    usage.serviceTier !== 'default'
  )
    return null;
  if (
    ![usage.inputTokens, usage.cachedInputTokens, usage.outputTokens, usage.reasoningTokens].every(
      validCount,
    ) ||
    usage.cachedInputTokens > usage.inputTokens ||
    usage.reasoningTokens > usage.outputTokens
  )
    return null;
  const uncached = usage.inputTokens - usage.cachedInputTokens;
  const numerator =
    BigInt(uncached) *
      BigInt(LIVING_MEMORY_ASSESSOR_RATE_CARD.microdollarsPerMillion.uncachedInput) +
    BigInt(usage.cachedInputTokens) *
      BigInt(LIVING_MEMORY_ASSESSOR_RATE_CARD.microdollarsPerMillion.cachedInputRead) +
    BigInt(usage.outputTokens) *
      BigInt(LIVING_MEMORY_ASSESSOR_RATE_CARD.microdollarsPerMillion.outputIncludingReasoning);
  return Number((numerator + 999_999n) / 1_000_000n);
}

export function reserveLivingMemoryAssessorCost(
  inputTokens: number,
  maximumOutputTokens: number,
): number | null {
  return priceLivingMemoryAssessorUsage({
    model: 'gpt-5.4-nano',
    serviceTier: 'default',
    inputTokens,
    cachedInputTokens: 0,
    outputTokens: maximumOutputTokens,
    reasoningTokens: maximumOutputTokens,
  });
}

function validCount(value: number): boolean {
  return Number.isSafeInteger(value) && value >= 0;
}
