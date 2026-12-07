import {
  LIVING_MEMORY_ASSESSOR_CONTRACT_VERSION,
  LIVING_MEMORY_ASSESSOR_INSTRUCTIONS,
  LIVING_MEMORY_ASSESSOR_INSTRUCTIONS_HASH,
  LIVING_MEMORY_ASSESSOR_MODEL,
  LIVING_MEMORY_ASSESSOR_SCHEMA_HASH,
  buildLivingMemoryAssessorProviderRequest,
  parseLivingMemoryAssessorResult,
} from './living-memory-assessor-request';
import type {
  LivingMemoryAssessorInput,
  LivingMemoryAssessorCandidate,
  LivingMemoryAssessorResult,
} from './living-memory-assessor.port';

const input: LivingMemoryAssessorInput = {
  schemaVersion: 1,
  messages: [
    {
      label: 't1',
      role: 'user',
      content: 'Participé en mi primer campeonato.',
      observedAt: '2026-07-29T12:00:00.000Z',
    },
    {
      label: 't2',
      role: 'assistant',
      content: '¿Cómo te sentiste?',
      observedAt: '2026-07-29T12:01:00.000Z',
    },
    {
      label: 't3',
      role: 'user',
      content: 'Emocionada y nerviosa; fue importante para mí.',
      observedAt: '2026-07-29T12:02:00.000Z',
    },
  ],
};

type ProviderResultFixture = Omit<LivingMemoryAssessorResult, 'candidate'> & {
  candidate: Omit<LivingMemoryAssessorCandidate, 'expiresAt'> & { expiresAt: null };
};

const providerResult = (): ProviderResultFixture => ({
  disposition: 'observed',
  reasonCodes: ['significant_user_narrative'],
  candidate: {
    kind: 'episode',
    narrative: 'Participó en su primer campeonato y contó cómo se sintió.',
    authority: 'user_narrated',
    temporalScope: 'durable',
    sensitivity: 'normal',
    salienceSignals: ['life_event', 'emotional_salience'],
    evidenceLabels: ['t1', 't3'],
    facets: [
      {
        kind: 'event',
        content: 'Participó en su primer campeonato.',
        attribution: 'user_stated',
        evidenceLabels: ['t1'],
      },
      {
        kind: 'emotion',
        content: 'Estaba emocionada y nerviosa.',
        attribution: 'user_stated',
        evidenceLabels: ['t3'],
      },
    ],
    expiresAt: null,
  },
});

describe('living memory assessor contract', () => {
  it('uses Nano with a strict provider-neutral request and no storage', () => {
    const request = buildLivingMemoryAssessorProviderRequest(input);

    expect(request).toMatchObject({
      model: 'gpt-5.4-nano',
      store: false,
      max_output_tokens: 1_600,
      text: {
        format: {
          type: 'json_schema',
          name: 'living_memory_assessment',
          strict: true,
        },
      },
    });
    expect(request.model).toBe(LIVING_MEMORY_ASSESSOR_MODEL);
    expect(request.text.format.schema).toMatchObject({
      additionalProperties: false,
      properties: {
        candidate: {
          properties: {
            evidenceLabels: {
              items: { enum: ['t1', 't2', 't3'] },
            },
          },
        },
      },
    });
    expect(JSON.stringify(request)).not.toContain('ownerId');
    expect(JSON.stringify(request)).not.toContain('conversationId');
    expect(JSON.stringify(request)).not.toContain('messageId');
  });

  it('keeps the assessor separate from conversational behavior', () => {
    expect(LIVING_MEMORY_ASSESSOR_CONTRACT_VERSION).toBe('living-memory-assessor-v1.5');
    expect(LIVING_MEMORY_ASSESSOR_INSTRUCTIONS).toContain(
      'you are not the conversational assistant',
    );
    expect(LIVING_MEMORY_ASSESSOR_INSTRUCTIONS).toContain('no keyword alone makes it durable');
    expect(LIVING_MEMORY_ASSESSOR_INSTRUCTIONS).toContain(
      'Temporal scope describes appropriate retention',
    );
    expect(LIVING_MEMORY_ASSESSOR_INSTRUCTIONS).toContain(
      'Use bounded only when the supplied evidence gives a specific future cutoff',
    );
    expect(LIVING_MEMORY_ASSESSOR_INSTRUCTIONS).toContain(
      'Do not add an interpretation facet merely to justify salience',
    );
    expect(LIVING_MEMORY_ASSESSOR_INSTRUCTIONS).toContain(
      'Sensitivity alone does not force review',
    );
    expect(LIVING_MEMORY_ASSESSOR_INSTRUCTIONS).toContain(
      'Never use candidate merely because the experience is emotionally sensitive',
    );
    expect(LIVING_MEMORY_ASSESSOR_INSTRUCTIONS).toContain(
      'An unresolved real-world outcome does not make the narrated memory itself ambiguous',
    );
    expect(LIVING_MEMORY_ASSESSOR_INSTRUCTIONS).toContain('use observed rather than candidate');
    expect(LIVING_MEMORY_ASSESSOR_INSTRUCTIONS).toContain('should remain with them');
    expect(LIVING_MEMORY_ASSESSOR_INSTRUCTIONS).toContain(
      'keep authority user_narrated and use observed rather than confirmed',
    );
    expect(LIVING_MEMORY_ASSESSOR_INSTRUCTIONS).toContain('must not replace that original event');
    expect(LIVING_MEMORY_ASSESSOR_INSTRUCTIONS).toContain('a time facet is mandatory');
    expect(LIVING_MEMORY_ASSESSOR_INSTRUCTIONS).toContain(
      'the exact evidence observedAt timestamp used as its reference',
    );
    expect(LIVING_MEMORY_ASSESSOR_INSTRUCTIONS).toContain(
      'The narrative must also preserve the relative relation',
    );
    expect(LIVING_MEMORY_ASSESSOR_INSTRUCTIONS).toContain(
      'Never turn missing, uncertain, separated, pending, or unresolved into death',
    );
    expect(LIVING_MEMORY_ASSESSOR_INSTRUCTIONS).not.toContain('emoji');
    expect(LIVING_MEMORY_ASSESSOR_INSTRUCTIONS_HASH).toMatch(/^[a-f0-9]{64}$/u);
    expect(LIVING_MEMORY_ASSESSOR_SCHEMA_HASH).toMatch(/^[a-f0-9]{64}$/u);
  });

  it('normalizes a closed structured result without adding authority', () => {
    expect(parseLivingMemoryAssessorResult(providerResult())).toEqual({
      disposition: 'observed',
      reasonCodes: ['significant_user_narrative'],
      candidate: {
        kind: 'episode',
        narrative: 'Participó en su primer campeonato y contó cómo se sintió.',
        authority: 'user_narrated',
        temporalScope: 'durable',
        sensitivity: 'normal',
        salienceSignals: ['life_event', 'emotional_salience'],
        evidenceLabels: ['t1', 't3'],
        facets: [
          {
            kind: 'event',
            content: 'Participó en su primer campeonato.',
            attribution: 'user_stated',
            evidenceLabels: ['t1'],
          },
          {
            kind: 'emotion',
            content: 'Estaba emocionada y nerviosa.',
            attribution: 'user_stated',
            evidenceLabels: ['t3'],
          },
        ],
      },
    });
  });

  it('accepts abstention without manufacturing a candidate', () => {
    expect(
      parseLivingMemoryAssessorResult({
        disposition: 'ignore',
        reasonCodes: ['incidental_detail'],
        candidate: null,
      }),
    ).toEqual({
      disposition: 'ignore',
      reasonCodes: ['incidental_detail'],
    });
  });

  it.each([
    [{ ...providerResult(), unexpected: true }],
    [{ ...providerResult(), disposition: 'activate' }],
    [
      {
        ...providerResult(),
        candidate: { ...providerResult().candidate, evidenceLabels: ['message-internal'] },
      },
    ],
    [
      {
        ...providerResult(),
        candidate: {
          ...providerResult().candidate,
          facets: [{ ...providerResult().candidate.facets[0], attribution: 'model_fact' }],
        },
      },
    ],
    [
      {
        ...providerResult(),
        candidate: { ...providerResult().candidate, extraAuthority: 'confirmed' },
      },
    ],
  ])('rejects malformed or expanded provider authority', (value) => {
    expect(parseLivingMemoryAssessorResult(value)).toBeNull();
  });
});
