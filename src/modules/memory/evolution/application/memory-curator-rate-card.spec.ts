import {
  MEMORY_CURATOR_RATE_CARD,
  priceMemoryCuratorUsage,
  reserveMemoryCuratorCost,
} from './memory-curator-rate-card';
import {
  buildMemoryCuratorProviderRequest,
  estimateMemoryCuratorProviderInputTokens,
} from './memory-curator-request';
import { parseOpenAiMemoryCuratorResponse } from '../infrastructure/openai-memory-curator';

describe('memory curator standard rate card', () => {
  it('prices the prior canary without charging reasoning twice', () => {
    expect(
      priceMemoryCuratorUsage({
        model: 'gpt-5.6-luna',
        serviceTier: 'default',
        inputTokens: 638,
        cachedInputTokens: 0,
        cacheWriteTokens: 0,
        outputTokens: 277,
        reasoningTokens: 82,
      }),
    ).toBe(2_300);
  });
  it('separates cached reads and cache writes and rounds conservatively', () => {
    expect(
      priceMemoryCuratorUsage({
        model: 'gpt-5.6-luna',
        serviceTier: 'default',
        inputTokens: 3,
        cachedInputTokens: 1,
        cacheWriteTokens: 1,
        outputTokens: 1,
        reasoningTokens: 1,
      }),
    ).toBe(9);
    expect(reserveMemoryCuratorCost(1, 400)).toBe(2_401);
  });
  it('rejects unknown model, snapshot, or tier and applies the long-context multiplier', () => {
    const base = {
      model: 'gpt-5.6-luna',
      serviceTier: 'default',
      inputTokens: 272_001,
      cachedInputTokens: 0,
      cacheWriteTokens: 0,
      outputTokens: 2,
      reasoningTokens: 1,
    };
    expect(priceMemoryCuratorUsage(base)).toBe(544_020);
    expect(priceMemoryCuratorUsage({ ...base, model: 'gpt-5.6-luna-unknown' })).toBeNull();
    expect(priceMemoryCuratorUsage({ ...base, serviceTier: 'priority' })).toBeNull();
  });
  it('parses the real Responses usage shape and keeps reasoning inside output tokens', () => {
    const parsed = parseOpenAiMemoryCuratorResponse({
      model: 'gpt-5.6-luna',
      service_tier: 'default',
      status: 'completed',
      usage: {
        input_tokens: 638,
        input_tokens_details: { cached_tokens: 0, cache_write_tokens: 0 },
        output_tokens: 277,
        output_tokens_details: { reasoning_tokens: 82 },
      },
      output_text: JSON.stringify({ outcome: 'completed', abstentionReason: null, proposals: [] }),
    });
    expect(parsed).toMatchObject({
      inputTokens: 638,
      outputTokens: 277,
      reasoningTokens: 82,
      cachedInputTokens: 0,
      cacheWriteTokens: 0,
      serviceTier: 'default',
      model: 'gpt-5.6-luna',
    });
  });
  it('pins the provider request to standard/default and remains far below long-context pricing', () => {
    const episode = {
      scope: { ownerId: 'synthetic-owner', grimorioId: 'synthetic-grimorio' },
      messages: [
        {
          id: 'message',
          role: 'user',
          content: 'Synthetic preference.',
          observedAt: '2026-07-22T00:00:00.000Z',
        },
      ],
      evidence: [
        {
          ownerId: 'synthetic-owner',
          grimorioId: 'synthetic-grimorio',
          conversationId: 'conversation',
          messageId: 'message',
          role: 'user',
          observedAt: '2026-07-22T00:00:00.000Z',
        },
      ],
      relatedCandidates: [],
      estimatedInputTokens: 5,
    } as const;
    const request = buildMemoryCuratorProviderRequest(episode);
    expect(request).toMatchObject({
      model: MEMORY_CURATOR_RATE_CARD.model,
      service_tier: 'default',
      max_output_tokens: 400,
    });
    expect(request.input[0]?.content.length).toBeLessThan(272_000);
    const fullPayloadEstimate = estimateMemoryCuratorProviderInputTokens(episode);
    expect(fullPayloadEstimate.totalTokens).toBeGreaterThan(episode.estimatedInputTokens);
    expect(fullPayloadEstimate.totalTokens).toBeGreaterThan(638);
    expect(reserveMemoryCuratorCost(fullPayloadEstimate.totalTokens, 400)).toBeGreaterThan(2_408);
  });
});
