import { buildLivingMemoryAssessorProviderRequest } from '../application/living-memory-assessor-request';
import type { LivingMemoryAssessorInput } from '../application/living-memory-assessor.port';
import { OpenAiLivingMemoryAssessor } from './openai-living-memory-assessor';

const input: LivingMemoryAssessorInput = {
  schemaVersion: 1,
  messages: [
    {
      label: 't1',
      role: 'user',
      content: 'Historia sintética.',
      observedAt: '2026-07-29T12:00:00.000Z',
    },
  ],
};

const assessment = {
  disposition: 'observed',
  reasonCodes: ['significant_user_narrative'],
  candidate: {
    kind: 'episode',
    narrative: 'La persona compartió una historia sintética importante.',
    authority: 'user_narrated',
    temporalScope: 'durable',
    sensitivity: 'normal',
    salienceSignals: ['stated_importance'],
    evidenceLabels: ['t1'],
    facets: [
      {
        kind: 'event',
        content: 'Compartió una historia sintética.',
        attribution: 'user_stated',
        evidenceLabels: ['t1'],
      },
    ],
    expiresAt: null,
  },
};

describe('OpenAiLivingMemoryAssessor', () => {
  it('calls the supplied client once with the frozen Nano request', async () => {
    const create = jest.fn().mockResolvedValue(response(assessment));
    const assessor = new OpenAiLivingMemoryAssessor({ create }, sequenceClock(100, 125));

    await expect(assessor.assess(input)).resolves.toMatchObject({
      outcome: 'completed',
      assessment: {
        disposition: 'observed',
        candidate: { kind: 'episode' },
      },
      runtimeMetadata: {
        providerOutcome: 'completed',
        schemaOutcome: 'valid',
        latencyMs: 25,
        inputTokens: 120,
        outputTokens: 40,
        model: 'gpt-5.4-nano',
      },
    });
    expect(create).toHaveBeenCalledTimes(1);
    expect(create).toHaveBeenCalledWith(buildLivingMemoryAssessorProviderRequest(input));
  });

  it.each([
    [{ ...response(assessment), status: 'incomplete' }, 'truncated', 'not_available'],
    [
      {
        ...response(assessment),
        output_text: '',
        output: [{ type: 'message', content: [{ type: 'refusal', refusal: 'declined' }] }],
      },
      'refused',
      'not_available',
    ],
    [{ ...response(assessment), output_text: '{bad json' }, 'invalid', 'invalid'],
    [
      response({ ...assessment, candidate: { ...assessment.candidate, internalId: 'forbidden' } }),
      'invalid',
      'invalid',
    ],
  ])('contains non-completed or invalid provider output', async (raw, outcome, schemaOutcome) => {
    const assessor = new OpenAiLivingMemoryAssessor({
      create: jest.fn().mockResolvedValue(raw),
    });

    await expect(assessor.assess(input)).resolves.toMatchObject({
      outcome,
      runtimeMetadata: { providerOutcome: outcome, schemaOutcome },
    });
  });

  it('sanitizes provider errors without retaining response text', async () => {
    const assessor = new OpenAiLivingMemoryAssessor({
      create: jest.fn().mockRejectedValue({ status: 429, message: 'private story and token' }),
    });

    const result = await assessor.assess(input);

    expect(result).toMatchObject({
      outcome: 'invalid',
      runtimeMetadata: {
        providerOutcome: 'error',
        errorCategory: 'provider_rate_limit_error',
      },
    });
    expect(JSON.stringify(result)).not.toContain('private story');
    expect(JSON.stringify(result)).not.toContain('token');
  });
});

function response(value: unknown): Record<string, unknown> {
  return {
    status: 'completed',
    model: 'gpt-5.4-nano',
    output_text: JSON.stringify(value),
    output: [],
    usage: {
      input_tokens: 120,
      output_tokens: 40,
      input_tokens_details: { cached_tokens: 10 },
      output_tokens_details: { reasoning_tokens: 5 },
    },
  };
}

function sequenceClock(...values: number[]): () => number {
  let index = 0;
  return () => values[Math.min(index++, values.length - 1)] ?? 0;
}
