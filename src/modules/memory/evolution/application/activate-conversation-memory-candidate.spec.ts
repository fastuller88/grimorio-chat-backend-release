import { ActivateConversationMemoryCandidate } from './activate-conversation-memory-candidate';
import type { EvolutionMemoryCandidate } from '../domain/memory-evolution';
import type { MemoryEvolutionRepository } from './memory-evolution-repository.port';

const scope = { ownerId: 'owner-a', grimorioId: 'grimorio-a' };
const scopes = (
  resolveOwnedConversationScope: jest.Mock,
): {
  resolveOwnedConversationScope: jest.Mock;
  resolveDefaultOwnerScope: jest.Mock;
} => ({
  resolveOwnedConversationScope,
  resolveDefaultOwnerScope: jest.fn(),
});
const candidate = (
  overrides: Partial<EvolutionMemoryCandidate> = {},
): EvolutionMemoryCandidate => ({
  id: 'candidate-a',
  ...scope,
  idempotencyKey: 'key-a',
  sourceMessageId: 'message-a',
  promptVersion: 'memory-curator-v1',
  kind: 'conversation_convention',
  status: 'candidate',
  claim: 'Prefiere aire visual y pausas naturales.',
  subject: 'conversation',
  evidence: [],
  explicitness: 'explicit_statement',
  temporalScope: 'durable',
  sensitivity: 'normal',
  validFrom: new Date('2026-07-23T00:00:00.000Z'),
  version: 1,
  createdAt: new Date('2026-07-23T00:00:00.000Z'),
  updatedAt: new Date('2026-07-23T00:00:00.000Z'),
  ...overrides,
});

describe('ActivateConversationMemoryCandidate', () => {
  it('activates an eligible candidate in the exact owned conversation scope', async () => {
    const current = candidate();
    const repository = {
      findOwnedCandidate: jest.fn().mockResolvedValue(current),
      activateOwnedCandidate: jest.fn().mockResolvedValue({ ...current, status: 'active' }),
    } as unknown as MemoryEvolutionRepository;
    const useCase = new ActivateConversationMemoryCandidate(
      scopes(jest.fn().mockResolvedValue(scope)),
      repository,
      () => new Date('2026-07-23T01:00:00.000Z'),
    );
    await expect(
      useCase.execute({
        ownerId: 'owner-a',
        conversationId: 'conversation-a',
        candidateId: 'candidate-a',
      }),
    ).resolves.toMatchObject({ status: 'active' });
    expect(repository.activateOwnedCandidate).toHaveBeenCalledWith(
      'candidate-a',
      scope,
      new Date('2026-07-23T01:00:00.000Z'),
    );
  });

  it('activates a sensitive living-memory candidate after the owner review action', async () => {
    const current = candidate({
      sensitivity: 'sensitive',
      livingMemory: {
        schemaVersion: 1,
        disposition: 'candidate',
        originalKind: 'episode',
        authority: 'user_narrated',
        activationEligible: true,
        salienceSignals: ['emotional_salience'],
        facets: [
          {
            kind: 'event',
            content: 'Su perro desapareció hace un mes.',
            attribution: 'user_stated',
            evidenceMessageIds: ['message-a'],
          },
        ],
      },
    });
    const repository = {
      findOwnedCandidate: jest.fn().mockResolvedValue(current),
      activateOwnedCandidate: jest.fn().mockResolvedValue({ ...current, status: 'active' }),
    } as unknown as MemoryEvolutionRepository;
    const useCase = new ActivateConversationMemoryCandidate(
      scopes(jest.fn().mockResolvedValue(scope)),
      repository,
    );

    await expect(
      useCase.execute({
        ownerId: 'owner-a',
        conversationId: 'conversation-a',
        candidateId: 'candidate-a',
      }),
    ).resolves.toMatchObject({ status: 'active', sensitivity: 'sensitive' });
    expect(repository.activateOwnedCandidate).toHaveBeenCalled();
  });

  it('refuses a sensitive legacy candidate without living-memory review metadata', async () => {
    const repository = {
      findOwnedCandidate: jest.fn().mockResolvedValue(candidate({ sensitivity: 'sensitive' })),
      activateOwnedCandidate: jest.fn(),
    } as unknown as MemoryEvolutionRepository;
    const useCase = new ActivateConversationMemoryCandidate(
      scopes(jest.fn().mockResolvedValue(scope)),
      repository,
    );
    await expect(
      useCase.execute({
        ownerId: 'owner-a',
        conversationId: 'conversation-a',
        candidateId: 'candidate-a',
      }),
    ).resolves.toBeNull();
    expect(repository.activateOwnedCandidate).not.toHaveBeenCalled();
  });

  it('does not reveal or mutate a candidate when the owned scope cannot be resolved', async () => {
    const repository = {
      findOwnedCandidate: jest.fn(),
      activateOwnedCandidate: jest.fn(),
    } as unknown as MemoryEvolutionRepository;
    const useCase = new ActivateConversationMemoryCandidate(
      scopes(jest.fn().mockResolvedValue(null)),
      repository,
    );

    await expect(
      useCase.execute({
        ownerId: 'owner-b',
        conversationId: 'conversation-a',
        candidateId: 'candidate-a',
      }),
    ).resolves.toBeNull();
    expect(repository.findOwnedCandidate).not.toHaveBeenCalled();
    expect(repository.activateOwnedCandidate).not.toHaveBeenCalled();
  });

  it('refuses a living-memory candidate containing an assistant hypothesis', async () => {
    const repository = {
      findOwnedCandidate: jest.fn().mockResolvedValue(
        candidate({
          livingMemory: {
            schemaVersion: 1,
            disposition: 'candidate',
            originalKind: 'episode',
            authority: 'user_narrated',
            activationEligible: false,
            salienceSignals: ['emotional_salience'],
            facets: [
              {
                kind: 'interpretation',
                content: 'Quizá el campeonato cambió su confianza.',
                attribution: 'assistant_hypothesis',
                evidenceMessageIds: ['message-a'],
              },
            ],
          },
        }),
      ),
      activateOwnedCandidate: jest.fn(),
    } as unknown as MemoryEvolutionRepository;
    const useCase = new ActivateConversationMemoryCandidate(
      scopes(jest.fn().mockResolvedValue(scope)),
      repository,
    );

    await expect(
      useCase.execute({
        ownerId: 'owner-a',
        conversationId: 'conversation-a',
        candidateId: 'candidate-a',
      }),
    ).resolves.toBeNull();
    expect(repository.activateOwnedCandidate).not.toHaveBeenCalled();
  });
});
