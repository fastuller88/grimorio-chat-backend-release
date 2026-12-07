import type { LivingMemoryAssessorResult } from './living-memory-assessor.port';
import {
  LIVING_MEMORY_MICROEPISODE_MAXIMUM_ESTIMATED_TOKENS,
  LIVING_MEMORY_MICROEPISODE_MAXIMUM_TURNS,
  buildLivingMemoryMicroepisode,
  type LivingMemorySourceTurn,
} from './living-memory-microepisode';

const turn = (
  index: number,
  overrides: Partial<LivingMemorySourceTurn> = {},
): LivingMemorySourceTurn => ({
  ownerId: 'owner-a',
  grimorioId: 'grimorio-a',
  conversationId: 'conversation-a',
  messageId: `message-${index}`,
  role: index % 2 === 0 ? 'assistant' : 'user',
  content: `Contenido ${index}`,
  observedAt: `2026-07-29T12:${String(index).padStart(2, '0')}:00.000Z`,
  ...overrides,
});

const build = (
  turns: readonly LivingMemorySourceTurn[],
): ReturnType<typeof buildLivingMemoryMicroepisode> =>
  buildLivingMemoryMicroepisode({
    scope: {
      ownerId: 'owner-a',
      grimorioId: 'grimorio-a',
      conversationId: 'conversation-a',
    },
    currentMessageId: turns.at(-1)?.messageId ?? 'missing',
    turns,
  });

const narratedEpisode = (
  overrides: Partial<NonNullable<LivingMemoryAssessorResult['candidate']>> = {},
): LivingMemoryAssessorResult => ({
  disposition: 'observed',
  reasonCodes: ['significant_user_narrative'],
  candidate: {
    kind: 'episode',
    narrative: 'La persona participó en su primer campeonato y contó cómo se sintió.',
    authority: 'user_narrated',
    temporalScope: 'durable',
    sensitivity: 'normal',
    salienceSignals: ['life_event', 'emotional_salience'],
    evidenceLabels: ['t1', 't2', 't3'],
    facets: [
      {
        kind: 'event',
        content: 'Participó en su primer campeonato.',
        attribution: 'user_stated',
        evidenceLabels: ['t1'],
      },
      {
        kind: 'emotion',
        content: 'Contó que estaba emocionada y nerviosa.',
        attribution: 'user_stated',
        evidenceLabels: ['t3'],
      },
    ],
    ...overrides,
  },
});

describe('living memory microepisode', () => {
  it('selects a chronological bounded suffix ending in the current user turn', () => {
    const turns = Array.from({ length: 15 }, (_, index) =>
      turn(index + 1, { role: index === 14 || index % 2 === 0 ? 'user' : 'assistant' }),
    );

    const result = build(turns);

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.microepisode.assessorInput.messages).toHaveLength(
      LIVING_MEMORY_MICROEPISODE_MAXIMUM_TURNS,
    );
    expect(result.microepisode.assessorInput.messages[0]).toMatchObject({
      label: 't1',
      content: 'Contenido 4',
    });
    expect(result.microepisode.assessorInput.messages.at(-1)).toMatchObject({
      label: 't12',
      role: 'user',
      content: 'Contenido 15',
    });
  });

  it('retains the event anchor across a short narrated episode and its follow-ups', () => {
    const turns = Array.from({ length: 11 }, (_, index) =>
      turn(index + 1, {
        role: index % 2 === 0 ? 'user' : 'assistant',
        content:
          index === 0 ? 'El acontecimiento que inició el relato.' : `Seguimiento ${index + 1}`,
      }),
    );

    const result = build(turns);

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.microepisode.assessorInput.messages).toHaveLength(11);
    expect(result.microepisode.assessorInput.messages[0]).toMatchObject({
      label: 't1',
      role: 'user',
      content: 'El acontecimiento que inició el relato.',
    });
    expect(result.microepisode.assessorInput.messages.at(-1)).toMatchObject({
      label: 't11',
      role: 'user',
      content: 'Seguimiento 11',
    });
  });

  it('stops at the token boundary without creating a non-contiguous episode', () => {
    const nearlyFull = 'a'.repeat(LIVING_MEMORY_MICROEPISODE_MAXIMUM_ESTIMATED_TOKENS * 4 - 20);
    const result = build([
      turn(1, { content: 'Este turno queda fuera.' }),
      turn(2, { role: 'assistant', content: 'Este turno también queda fuera.' }),
      turn(3, { role: 'user', content: nearlyFull }),
    ]);

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.microepisode.assessorInput.messages).toEqual([
      expect.objectContaining({ label: 't1', content: nearlyFull }),
    ]);
    expect(result.microepisode.estimatedTokens).toBeLessThanOrEqual(
      LIVING_MEMORY_MICROEPISODE_MAXIMUM_ESTIMATED_TOKENS,
    );
  });

  it('fails closed when the current user turn alone exceeds the budget', () => {
    const result = build([
      turn(1, {
        role: 'user',
        content: 'a'.repeat(LIVING_MEMORY_MICROEPISODE_MAXIMUM_ESTIMATED_TOKENS * 4 + 1),
      }),
    ]);

    expect(result).toEqual({ ok: false, reason: 'current_turn_exceeds_budget' });
  });

  it('requires an ordered final current user turn', () => {
    expect(
      buildLivingMemoryMicroepisode({
        scope: {
          ownerId: 'owner-a',
          grimorioId: 'grimorio-a',
          conversationId: 'conversation-a',
        },
        currentMessageId: 'message-1',
        turns: [turn(1), turn(2)],
      }),
    ).toEqual({ ok: false, reason: 'current_turn_must_be_final' });
    expect(build([turn(2), turn(1)])).toEqual({
      ok: false,
      reason: 'source_turns_not_chronological',
    });
    expect(build([turn(2, { role: 'assistant' })])).toEqual({
      ok: false,
      reason: 'current_user_turn_required',
    });
  });

  it('rejects duplicate messages and any foreign scope before sanitization', () => {
    expect(build([turn(1), turn(2, { messageId: 'message-1', role: 'user' })])).toEqual({
      ok: false,
      reason: 'duplicate_message_id',
    });
    expect(build([turn(1, { ownerId: 'owner-b' })])).toEqual({
      ok: false,
      reason: 'source_scope_mismatch',
    });
    expect(build([turn(1, { conversationId: 'conversation-b' })])).toEqual({
      ok: false,
      reason: 'source_scope_mismatch',
    });
  });

  it('exposes only ephemeral labels, roles, content, and time to an assessor', () => {
    const result = build([turn(1)]);

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const serialized = JSON.stringify(result.microepisode.assessorInput);
    expect(serialized).not.toContain('owner-a');
    expect(serialized).not.toContain('grimorio-a');
    expect(serialized).not.toContain('conversation-a');
    expect(serialized).not.toContain('message-1');
    expect(JSON.stringify(result.microepisode)).not.toContain('message-1');
    expect(JSON.parse(serialized)).toEqual({
      schemaVersion: 1,
      messages: [
        {
          label: 't1',
          role: 'user',
          content: 'Contenido 1',
          observedAt: '2026-07-29T12:01:00.000Z',
        },
      ],
    });
  });

  it('resolves assessor labels back to backend-owned evidence', () => {
    const result = build([
      turn(1, {
        role: 'user',
        content: 'Participé en mi primer campeonato.',
      }),
      turn(2, {
        role: 'assistant',
        content: '¿Cómo te sentiste?',
      }),
      turn(3, {
        role: 'user',
        content: 'Emocionada y nerviosa; fue importante para mí.',
      }),
    ]);

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const resolution = result.microepisode.resolve(narratedEpisode());
    expect(resolution.ok).toBe(true);
    if (!resolution.ok) return;
    expect(resolution.assessment.disposition).toBe('observed');
    expect(resolution.assessment.candidate).toMatchObject({
      ownerId: 'owner-a',
      grimorioId: 'grimorio-a',
    });
    expect(
      resolution.assessment.candidate?.evidence.map(({ messageId, role }) => ({
        messageId,
        role,
      })),
    ).toEqual([
      { messageId: 'message-1', role: 'user' },
      { messageId: 'message-2', role: 'assistant' },
      { messageId: 'message-3', role: 'user' },
    ]);
    expect(
      resolution.assessment.candidate?.facets.some(
        ({ kind, evidenceMessageIds }) =>
          kind === 'emotion' && evidenceMessageIds.join(',') === 'message-3',
      ),
    ).toBe(true);
  });

  it('rejects unknown, duplicate, or stale evidence labels', () => {
    const result = build([turn(1)]);

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(
      result.microepisode.resolve(
        narratedEpisode({
          evidenceLabels: ['t1', 't2'],
          facets: [
            {
              kind: 'event',
              content: 'Un evento.',
              attribution: 'user_stated',
              evidenceLabels: ['t1'],
            },
          ],
        }),
      ),
    ).toEqual({ ok: false, reasons: ['unknown_evidence_label'] });
    expect(
      result.microepisode.resolve(
        narratedEpisode({
          evidenceLabels: ['t1', 't1'],
          facets: [
            {
              kind: 'event',
              content: 'Un evento.',
              attribution: 'user_stated',
              evidenceLabels: ['t1'],
            },
          ],
        }),
      ),
    ).toEqual({ ok: false, reasons: ['duplicate_evidence_label'] });
  });

  it('requires every candidate to cite the triggering user turn', () => {
    const result = build([
      turn(1, { role: 'user' }),
      turn(2, { role: 'assistant' }),
      turn(3, { role: 'user' }),
    ]);

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(
      result.microepisode.resolve(
        narratedEpisode({
          evidenceLabels: ['t1'],
          facets: [
            {
              kind: 'event',
              content: 'Un evento anterior.',
              attribution: 'user_stated',
              evidenceLabels: ['t1'],
            },
          ],
        }),
      ),
    ).toEqual({ ok: false, reasons: ['current_user_evidence_required'] });
  });

  it('keeps assistant interpretation reviewable and rejects user attribution to assistant text', () => {
    const result = build([
      turn(1, { role: 'user' }),
      turn(2, { role: 'assistant' }),
      turn(3, { role: 'user' }),
    ]);

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(
      result.microepisode.resolve({
        ...narratedEpisode(),
        disposition: 'candidate',
        candidate: {
          ...narratedEpisode().candidate!,
          facets: [
            {
              kind: 'event',
              content: 'La persona contó un acontecimiento.',
              attribution: 'user_stated',
              evidenceLabels: ['t1'],
            },
            {
              kind: 'interpretation',
              content: 'Podría representar una etapa nueva.',
              attribution: 'assistant_hypothesis',
              evidenceLabels: ['t2'],
            },
          ],
        },
      }),
    ).toMatchObject({ ok: true });
    expect(
      result.microepisode.resolve(
        narratedEpisode({
          facets: [
            {
              kind: 'event',
              content: 'La persona participó en un campeonato.',
              attribution: 'user_stated',
              evidenceLabels: ['t2'],
            },
          ],
        }),
      ),
    ).toEqual({ ok: false, reasons: ['user_attribution_requires_user_evidence'] });
  });

  it('accepts abstention and lineage routing without manufacturing a candidate', () => {
    const result = build([turn(1)]);

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(
      result.microepisode.resolve({
        disposition: 'ignore',
        reasonCodes: ['incidental_detail'],
      }),
    ).toEqual({
      ok: true,
      assessment: {
        disposition: 'ignore',
        reasonCodes: ['incidental_detail'],
      },
    });
    expect(
      result.microepisode.resolve({
        disposition: 'route_to_lineage',
        reasonCodes: ['conversation_preference'],
      }),
    ).toMatchObject({ ok: true });
  });
});
