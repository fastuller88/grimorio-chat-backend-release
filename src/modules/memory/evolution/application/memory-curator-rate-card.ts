export const MEMORY_CURATOR_RATE_CARD = Object.freeze({
  id: 'gpt-5.6-luna-standard-2026-07-22',
  reviewedAt: '2026-07-22',
  model: 'gpt-5.6-luna',
  serviceTiers: ['default'] as const,
  microdollarsPerMillion: {
    uncachedInput: 1_000_000,
    cachedInputRead: 100_000,
    outputIncludingReasoning: 6_000_000,
    cacheWrite: 1_250_000,
  },
  longContextThresholdInputTokens: 272_000,
  sources: [
    'https://developers.openai.com/api/docs/models/gpt-5.6-luna',
    'https://openai.com/index/gpt-5-6/',
  ],
});

export interface MemoryCuratorBillableUsage {
  readonly model: string;
  readonly serviceTier: string;
  readonly inputTokens: number;
  readonly cachedInputTokens: number;
  readonly cacheWriteTokens: number;
  readonly outputTokens: number;
  readonly reasoningTokens: number;
}

export function priceMemoryCuratorUsage(usage: MemoryCuratorBillableUsage): number | null {
  if (usage.model !== MEMORY_CURATOR_RATE_CARD.model || usage.serviceTier !== 'default')
    return null;
  if (
    ![
      usage.inputTokens,
      usage.cachedInputTokens,
      usage.cacheWriteTokens,
      usage.outputTokens,
      usage.reasoningTokens,
    ].every(validCount)
  )
    return null;
  if (usage.cachedInputTokens + usage.cacheWriteTokens > usage.inputTokens) return null;
  if (usage.reasoningTokens > usage.outputTokens) return null;
  const uncached = usage.inputTokens - usage.cachedInputTokens - usage.cacheWriteTokens;
  const long = usage.inputTokens > MEMORY_CURATOR_RATE_CARD.longContextThresholdInputTokens;
  const numerator =
    BigInt(uncached) *
      BigInt(MEMORY_CURATOR_RATE_CARD.microdollarsPerMillion.uncachedInput) *
      BigInt(long ? 4 : 2) +
    BigInt(usage.cachedInputTokens) *
      BigInt(MEMORY_CURATOR_RATE_CARD.microdollarsPerMillion.cachedInputRead) *
      BigInt(long ? 4 : 2) +
    BigInt(usage.cacheWriteTokens) *
      BigInt(MEMORY_CURATOR_RATE_CARD.microdollarsPerMillion.cacheWrite) *
      BigInt(long ? 4 : 2) +
    BigInt(usage.outputTokens) *
      BigInt(MEMORY_CURATOR_RATE_CARD.microdollarsPerMillion.outputIncludingReasoning) *
      BigInt(long ? 3 : 2);
  const denominator = 2_000_000n;
  return Number((numerator + denominator - 1n) / denominator);
}

export function reserveMemoryCuratorCost(
  inputTokens: number,
  maximumOutputTokens: number,
): number | null {
  return priceMemoryCuratorUsage({
    model: 'gpt-5.6-luna',
    serviceTier: 'default',
    inputTokens,
    cachedInputTokens: 0,
    cacheWriteTokens: 0,
    outputTokens: maximumOutputTokens,
    reasoningTokens: maximumOutputTokens,
  });
}

function validCount(value: number): boolean {
  return Number.isSafeInteger(value) && value >= 0;
}
