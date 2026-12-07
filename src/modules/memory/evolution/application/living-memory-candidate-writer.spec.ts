import type { LivingMemoryAssessment } from '../domain/living-memory';
import type { EvolutionMemoryCandidate } from '../domain/memory-evolution';
import type { MemoryEvolutionRepository } from './memory-evolution-repository.port';
import {
  RepositoryLivingMemoryCandidateWriter,
  isLivingMemoryActivationEligible,
  toEvolutionCandidate,
} from './living-memory-candidate-writer';
import { ExactScopeMemoryEvolutionWriteEligibility } from './memory-evolution-write-eligibility.port';

const now = new Date('2026-07-29T15:00:00.000Z');
const assessment = (overrides: Partial<LivingMemoryAssessment> = {}): LivingMemoryAssessment => ({
  disposition: 'observed',
  reasonCodes: ['significant_user_narrative'],
  candidate: {
    schemaVersion: 1,
    ownerId: 'owner-a',
    grimorioId: 'grimorio-a',
    kind: 'episode',
    narrative: 'Participó en su primer campeonato y se sintió emocionada y nerviosa.',
    authority: 'user_narrated',
    temporalScope: 'durable',
    sensitivity: 'normal',
    salienceSignals: ['life_event', 'emotional_salience'],
    evidence: [
      {
        ownerId: 'owner-a',
        grimorioId: 'grimorio-a',
        conversationId: 'conversation-a',
        messageId: 'message-a',
        role: 'user',
        observedAt: now.toISOString(),
      },
    ],
    facets: [
      {
        kind: 'event',
        content: 'Participó en su primer campeonato.',
        attribution: 'user_stated',
        evidenceMessageIds: ['message-a'],
      },
      {
        kind: 'emotion',
        content: 'Se sintió emocionada y nerviosa.',
        attribution: 'user_stated',
        evidenceMessageIds: ['message-a'],
      },
    ],
  },
  ...overrides,
});

describe('RepositoryLivingMemoryCandidateWriter', () => {
  it('persists one deterministic, owner-scoped observed memory as active', async () => {
    const created: EvolutionMemoryCandidate[] = [];
    const repository = repositoryWithCreate((candidate) => {
      created.push(candidate);
      return Promise.resolve('created');
    });
    const writer = new RepositoryLivingMemoryCandidateWriter(
      repository,
      new ExactScopeMemoryEvolutionWriteEligibility([
        { ownerId: 'owner-a', grimorioId: 'grimorio-a' },
      ]),
    );

    await expect(
      writer.write({
        assessment: assessment(),
        sourceMessageId: 'message-a',
        observedAt: now,
      }),
    ).resolves.toMatchObject({ outcome: 'created' });
    expect(created).toHaveLength(1);
    expect(created[0]).toMatchObject({
      ownerId: 'owner-a',
      grimorioId: 'grimorio-a',
      sourceMessageId: 'message-a',
      kind: 'episode',
      status: 'active',
      sensitivity: 'normal',
      livingMemory: {
        disposition: 'observed',
        originalKind: 'episode',
        facets: [
          { kind: 'event', attribution: 'user_stated' },
          { kind: 'emotion', attribution: 'user_stated' },
        ],
      },
    });
    expect(created[0]?.id).toBe(toEvolutionCandidate(assessment(), 'message-a', now)?.id);
  });

  it('is idempotent for the same evidence and contract', async () => {
    const ids: string[] = [];
    const repository = repositoryWithCreate((candidate) => {
      ids.push(candidate.id);
      return Promise.resolve(ids.length === 1 ? 'created' : 'existing');
    });
    const writer = new RepositoryLivingMemoryCandidateWriter(
      repository,
      new ExactScopeMemoryEvolutionWriteEligibility([
        { ownerId: 'owner-a', grimorioId: 'grimorio-a' },
      ]),
    );
    const input = {
      assessment: assessment(),
      sourceMessageId: 'message-a',
      observedAt: now,
    };

    await expect(writer.write(input)).resolves.toMatchObject({ outcome: 'created' });
    await expect(writer.write(input)).resolves.toMatchObject({ outcome: 'already_applied' });
    expect(new Set(ids).size).toBe(1);
  });

  it('writes nothing outside the exact scope', async () => {
    const createCandidate = jest.fn();
    const repository = repositoryWithCreate(createCandidate);
    const writer = new RepositoryLivingMemoryCandidateWriter(
      repository,
      new ExactScopeMemoryEvolutionWriteEligibility([
        { ownerId: 'owner-b', grimorioId: 'grimorio-a' },
      ]),
    );

    await expect(
      writer.write({
        assessment: assessment(),
        sourceMessageId: 'message-a',
        observedAt: now,
      }),
    ).resolves.toMatchObject({ outcome: 'no_write', reason: 'write_scope_not_eligible' });
    expect(createCandidate).not.toHaveBeenCalled();
  });

  it.each(['sensitive', 'highly_sensitive'] as const)(
    'persists a directly narrated %s episode as active',
    async (sensitivity) => {
      const created: EvolutionMemoryCandidate[] = [];
      const repository = repositoryWithCreate((candidate) => {
        created.push(candidate);
        return Promise.resolve('created');
      });
      const writer = new RepositoryLivingMemoryCandidateWriter(
        repository,
        new ExactScopeMemoryEvolutionWriteEligibility([
          { ownerId: 'owner-a', grimorioId: 'grimorio-a' },
        ]),
      );
      const dogEpisode = assessment({
        disposition: 'observed',
        candidate: {
          ...assessment().candidate!,
          narrative:
            'Su perro desapareció hace un mes; siente tristeza y aprende a vivir con ese vacío.',
          sensitivity,
          facets: [
            {
              kind: 'event',
              content: 'Su perro desapareció hace un mes.',
              attribution: 'user_stated',
              evidenceMessageIds: ['message-a'],
            },
            {
              kind: 'emotion',
              content: 'Siente tristeza.',
              attribution: 'user_stated',
              evidenceMessageIds: ['message-a'],
            },
            {
              kind: 'meaning',
              content: 'Aprende a vivir con ese vacío.',
              attribution: 'user_stated',
              evidenceMessageIds: ['message-a'],
            },
          ],
        },
      });

      await expect(
        writer.write({
          assessment: dogEpisode,
          sourceMessageId: 'message-a',
          observedAt: now,
        }),
      ).resolves.toMatchObject({ outcome: 'created' });
      expect(created).toHaveLength(1);
      expect(created[0]).toMatchObject({
        status: 'active',
        sensitivity,
        livingMemory: {
          originalKind: 'episode',
          activationEligible: true,
        },
      });
    },
  );

  it('keeps an ambiguous but otherwise eligible assessment inactive', async () => {
    const created: EvolutionMemoryCandidate[] = [];
    const writer = new RepositoryLivingMemoryCandidateWriter(
      repositoryWithCreate((candidate) => {
        created.push(candidate);
        return Promise.resolve('created');
      }),
      new ExactScopeMemoryEvolutionWriteEligibility([
        { ownerId: 'owner-a', grimorioId: 'grimorio-a' },
      ]),
    );

    await expect(
      writer.write({
        assessment: assessment({ disposition: 'candidate' }),
        sourceMessageId: 'message-a',
        observedAt: now,
      }),
    ).resolves.toMatchObject({ outcome: 'created' });
    expect(created[0]).toMatchObject({
      status: 'candidate',
      livingMemory: { activationEligible: true },
    });
  });

  it('persists an explicitly confirmed memory as active', async () => {
    const created: EvolutionMemoryCandidate[] = [];
    const writer = new RepositoryLivingMemoryCandidateWriter(
      repositoryWithCreate((candidate) => {
        created.push(candidate);
        return Promise.resolve('created');
      }),
      new ExactScopeMemoryEvolutionWriteEligibility([
        { ownerId: 'owner-a', grimorioId: 'grimorio-a' },
      ]),
    );

    await expect(
      writer.write({
        assessment: assessment({
          disposition: 'confirmed',
          candidate: {
            ...assessment().candidate!,
            authority: 'explicitly_confirmed',
          },
        }),
        sourceMessageId: 'message-a',
        observedAt: now,
      }),
    ).resolves.toMatchObject({ outcome: 'created' });
    expect(created[0]).toMatchObject({
      status: 'active',
      livingMemory: {
        disposition: 'confirmed',
        authority: 'explicitly_confirmed',
      },
    });
  });

  it('does not persist a secret', async () => {
    const createCandidate = jest.fn();
    const writer = new RepositoryLivingMemoryCandidateWriter(
      repositoryWithCreate(createCandidate),
      new ExactScopeMemoryEvolutionWriteEligibility([
        { ownerId: 'owner-a', grimorioId: 'grimorio-a' },
      ]),
    );

    await expect(
      writer.write({
        assessment: assessment({
          disposition: 'candidate',
          candidate: { ...assessment().candidate!, sensitivity: 'secret' },
        }),
        sourceMessageId: 'message-a',
        observedAt: now,
      }),
    ).resolves.toMatchObject({
      outcome: 'no_write',
      reason: 'living_memory_assessment_invalid',
    });
    expect(createCandidate).not.toHaveBeenCalled();
  });

  it('marks assistant interpretations as ineligible for activation', () => {
    const candidate = toEvolutionCandidate(
      assessment({
        disposition: 'candidate',
        candidate: {
          ...assessment().candidate!,
          facets: [
            ...assessment().candidate!.facets,
            {
              kind: 'interpretation',
              content: 'Quizá este momento cambió su confianza.',
              attribution: 'assistant_hypothesis',
              evidenceMessageIds: ['message-a'],
            },
          ],
        },
      }),
      'message-a',
      now,
    );
    expect(candidate).not.toBeNull();
    expect(isLivingMemoryActivationEligible(candidate!)).toBe(false);
  });
});

function repositoryWithCreate(
  create: (candidate: EvolutionMemoryCandidate) => Promise<'created' | 'existing' | 'conflict'>,
): MemoryEvolutionRepository {
  return {
    createCandidate: create,
    findOwnedCandidate: () => Promise.resolve(null),
    deleteOwnedCandidate: () => Promise.resolve('not_found'),
    applyCorrectionAtomically: () => Promise.resolve('not_found'),
    applyExactForgetAtomically: () => Promise.resolve('not_found'),
    listEligibleRelatedCandidates: () => Promise.resolve({ items: [], poolTruncated: false }),
  };
}
