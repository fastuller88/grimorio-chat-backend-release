import { buildMemoryCuratorProviderRequest } from '../application/memory-curator-request';
import { OpenAiMemoryCurator } from './openai-memory-curator';
import { validateMemoryProposal } from '../application/memory-proposal-validator';
import type { MemoryEpisodeInput, MemoryProposal } from '../domain/memory-evolution';

const scope = { ownerId: 'synthetic-owner', grimorioId: 'synthetic-lineage' };
const episode: MemoryEpisodeInput = {
  scope,
  messages: [
    {
      id: 'synthetic-message',
      role: 'user',
      content: 'Synthetic preference statement.',
      observedAt: '2026-07-22T12:00:00.000Z',
    },
  ],
  evidence: [
    {
      ...scope,
      conversationId: 'synthetic-conversation',
      messageId: 'synthetic-message',
      role: 'user',
      observedAt: '2026-07-22T12:00:00.000Z',
    },
  ],
  relatedCandidates: [],
  estimatedInputTokens: 8,
};
const proposal: MemoryProposal = {
  proposalId: 'synthetic-proposal',
  scope,
  action: 'create_candidate',
  kind: 'preference',
  claim: 'Synthetic concise preference.',
  subject: 'user',
  evidence: episode.evidence,
  relatedMemoryIds: [],
  explicitness: 'explicit_statement',
  futureUtility: 'medium',
  temporalScope: 'durable',
  sensitivity: 'normal',
  rationaleCode: 'explicit_preference',
};

describe('OpenAiMemoryCurator', () => {
  it('uses the canonical runtime request once with store false and no retry', async () => {
    const create = jest
      .fn()
      .mockResolvedValue(
        response({ outcome: 'completed', abstentionReason: null, proposals: [providerProposal()] }),
      );
    const curator = new OpenAiMemoryCurator({ create }, sequenceClock(100, 125));
    const result = await curator.analyze(episode);
    expect(result).toMatchObject({
      outcome: 'completed',
      proposals: [{ proposalId: proposal.proposalId }],
      runtimeMetadata: {
        providerOutcome: 'completed',
        schemaOutcome: 'valid',
        latencyMs: 25,
        inputTokens: 120,
        outputTokens: 30,
      },
    });
    expect(create).toHaveBeenCalledTimes(1);
    expect(create).toHaveBeenCalledWith(buildMemoryCuratorProviderRequest(episode));
    expect(
      validateMemoryProposal(
        result.proposals[0]!,
        episode,
        new Date('2026-07-22T12:01:00.000Z'),
        'synthetic-idempotency-key',
      ),
    ).toMatchObject({ type: 'candidate_plan', candidate: { status: 'candidate' } });
  });

  it.each([
    [response({ outcome: 'completed', proposals: [{}] }), 'invalid', 'invalid'],
    [{ ...response({}), status: 'incomplete' }, 'truncated', 'not_available'],
    [
      {
        ...response({}),
        output_text: '',
        output: [{ type: 'message', content: [{ type: 'refusal', refusal: 'declined' }] }],
      },
      'refused',
      'not_available',
    ],
  ])('contains non-completed or invalid structured output', async (raw, outcome, schemaOutcome) => {
    const curator = new OpenAiMemoryCurator({ create: jest.fn().mockResolvedValue(raw) });
    await expect(curator.analyze(episode)).resolves.toMatchObject({
      outcome,
      proposals: [],
      runtimeMetadata: { providerOutcome: outcome, schemaOutcome },
    });
  });

  it('sanitizes HTTP errors without throwing or retaining provider text', async () => {
    const curator = new OpenAiMemoryCurator({
      create: jest.fn().mockRejectedValue({ status: 429, message: 'secret claim and token' }),
    });
    const result = await curator.analyze(episode);
    expect(result).toMatchObject({
      outcome: 'invalid',
      abstentionReason: 'provider_request_failed',
      runtimeMetadata: { errorCategory: 'provider_rate_limit_error' },
    });
    expect(JSON.stringify(result)).not.toContain('secret claim');
    expect(JSON.stringify(result)).not.toContain('token');
  });
});

function providerProposal(): Record<string, unknown> {
  return {
    ...proposal,
    kind: proposal.kind ?? null,
    claim: proposal.claim ?? null,
    subject: proposal.subject ?? null,
  };
}
function response(value: unknown): Record<string, unknown> {
  return {
    status: 'completed',
    output_text: JSON.stringify(value),
    output: [],
    usage: { input_tokens: 120, output_tokens: 30 },
  };
}
function sequenceClock(...values: number[]): () => number {
  let index = 0;
  return () => values[Math.min(index++, values.length - 1)] ?? 0;
}
