import {
  LIVING_MEMORY_SCHEMA_VERSION,
  type LivingMemoryAssessment,
  type LivingMemoryCandidate,
  validateLivingMemoryAssessment,
} from './living-memory';

const evidence = (
  overrides: Partial<LivingMemoryCandidate['evidence'][number]> = {},
): LivingMemoryCandidate['evidence'][number] => ({
  ownerId: 'owner-a',
  grimorioId: 'grimorio-a',
  conversationId: 'conversation-a',
  messageId: 'message-user',
  role: 'user',
  observedAt: '2026-07-29T12:00:00.000Z',
  ...overrides,
});

const episode = (overrides: Partial<LivingMemoryCandidate> = {}): LivingMemoryCandidate => ({
  schemaVersion: LIVING_MEMORY_SCHEMA_VERSION,
  ownerId: 'owner-a',
  grimorioId: 'grimorio-a',
  kind: 'episode',
  narrative:
    'La persona participó en su primer campeonato de tenis y contó que se sentía emocionada y nerviosa.',
  authority: 'user_narrated',
  temporalScope: 'durable',
  sensitivity: 'normal',
  salienceSignals: ['life_event', 'emotional_salience'],
  evidence: [evidence()],
  facets: [
    {
      kind: 'event',
      content: 'Participó en su primer campeonato de tenis.',
      attribution: 'user_stated',
      evidenceMessageIds: ['message-user'],
    },
    {
      kind: 'emotion',
      content: 'Se sentía emocionada y nerviosa.',
      attribution: 'user_stated',
      evidenceMessageIds: ['message-user'],
    },
  ],
  ...overrides,
});

const assessment = (overrides: Partial<LivingMemoryAssessment> = {}): LivingMemoryAssessment => ({
  disposition: 'observed',
  reasonCodes: ['significant_user_narrative'],
  candidate: episode(),
  ...overrides,
});

describe('living memory contract', () => {
  it('keeps a narrated event and its user-stated emotional trace separately', () => {
    expect(validateLivingMemoryAssessment(assessment())).toEqual({ valid: true });
  });

  it('allows an assistant interpretation only in a reviewable candidate', () => {
    const candidate = episode({
      facets: [
        ...episode().facets,
        {
          kind: 'interpretation',
          content: 'El campeonato podría representar el comienzo de una etapa nueva.',
          attribution: 'assistant_hypothesis',
          evidenceMessageIds: ['message-assistant'],
        },
      ],
      evidence: [
        evidence(),
        evidence({
          messageId: 'message-assistant',
          role: 'assistant',
          observedAt: '2026-07-29T12:01:00.000Z',
        }),
      ],
    });

    expect(
      validateLivingMemoryAssessment(assessment({ disposition: 'candidate', candidate })),
    ).toEqual({ valid: true });
    expect(validateLivingMemoryAssessment(assessment({ candidate }))).toEqual({
      valid: false,
      reasons: ['assistant_hypothesis_requires_review'],
    });
  });

  it('never lets an assistant hypothesis masquerade as an emotion or event', () => {
    const candidate = episode({
      facets: [
        {
          kind: 'emotion',
          content: 'La persona probablemente sentía miedo.',
          attribution: 'assistant_hypothesis',
          evidenceMessageIds: ['message-user'],
        },
      ],
    });

    const validation = validateLivingMemoryAssessment(assessment({ candidate }));
    expect(validation.valid).toBe(false);
    if (validation.valid) return;
    expect(validation.reasons).toEqual(
      expect.arrayContaining([
        'episode_event_required',
        'assistant_hypothesis_must_be_interpretation',
        'assistant_hypothesis_requires_review',
      ]),
    );
  });

  it('rejects foreign evidence even when its opaque identifiers are otherwise valid', () => {
    const candidate = episode({
      evidence: [evidence({ ownerId: 'owner-b' })],
    });

    expect(validateLivingMemoryAssessment(assessment({ candidate }))).toEqual({
      valid: false,
      reasons: ['evidence_scope_mismatch'],
    });
  });

  it('requires explicit authority for a confirmed memory', () => {
    expect(validateLivingMemoryAssessment(assessment({ disposition: 'confirmed' }))).toEqual({
      valid: false,
      reasons: ['confirmed_requires_explicit_authority'],
    });
    expect(
      validateLivingMemoryAssessment(
        assessment({
          disposition: 'confirmed',
          candidate: episode({ authority: 'explicitly_confirmed' }),
        }),
      ),
    ).toEqual({ valid: true });
  });

  it('keeps lineage routing and ignored secrets outside memory candidates', () => {
    expect(
      validateLivingMemoryAssessment({
        disposition: 'route_to_lineage',
        reasonCodes: ['conversation_preference'],
      }),
    ).toEqual({ valid: true });
    expect(
      validateLivingMemoryAssessment({
        disposition: 'ignore',
        reasonCodes: ['secret_detected'],
      }),
    ).toEqual({ valid: true });
    expect(
      validateLivingMemoryAssessment(assessment({ candidate: episode({ sensitivity: 'secret' }) })),
    ).toEqual({
      valid: false,
      reasons: ['secret_not_persistable'],
    });
  });

  it.each(['sensitive', 'highly_sensitive'] as const)(
    'accepts a directly narrated %s experience as observed',
    (sensitivity) => {
      expect(
        validateLivingMemoryAssessment(assessment({ candidate: episode({ sensitivity }) })),
      ).toEqual({ valid: true });
    },
  );

  it('keeps an actually ambiguous sensitive narrative as a candidate', () => {
    expect(
      validateLivingMemoryAssessment(
        assessment({
          disposition: 'candidate',
          candidate: episode({ sensitivity: 'sensitive' }),
        }),
      ),
    ).toEqual({ valid: true });
  });

  it('does not attribute assistant-only evidence to the user', () => {
    const candidate = episode({
      evidence: [evidence({ messageId: 'message-assistant', role: 'assistant' })],
      facets: [
        {
          kind: 'event',
          content: 'Participó en un campeonato.',
          attribution: 'user_stated',
          evidenceMessageIds: ['message-assistant'],
        },
      ],
    });

    expect(validateLivingMemoryAssessment(assessment({ candidate }))).toEqual({
      valid: false,
      reasons: ['user_evidence_required', 'user_attribution_requires_user_evidence'],
    });
  });

  it('requires an expiration before a bounded memory can become observable', () => {
    expect(
      validateLivingMemoryAssessment(
        assessment({ candidate: episode({ temporalScope: 'bounded' }) }),
      ),
    ).toEqual({
      valid: false,
      reasons: ['bounded_expiration_required'],
    });
    expect(
      validateLivingMemoryAssessment(
        assessment({
          candidate: episode({
            temporalScope: 'bounded',
            expiresAt: '2026-08-29T12:00:00.000Z',
          }),
        }),
      ),
    ).toEqual({ valid: true });
  });
});
