import type { GrimorioScopeResolverPort } from '../../../conversations/application/grimorio-scope-resolver.port';
import type { EvolutionMemoryCandidate } from '../domain/memory-evolution';
import { GetOwnedActiveMemoryCandidate } from './get-owned-active-memory-candidate';
import type { MemoryEvolutionRepository } from './memory-evolution-repository.port';

describe('GetOwnedActiveMemoryCandidate', () => {
  const scopes = {
    resolveOwnedConversationScope: jest.fn(),
  } as unknown as GrimorioScopeResolverPort;
  const repository = {
    findOwnedCandidate: jest.fn(),
  } as unknown as MemoryEvolutionRepository;
  const useCase = new GetOwnedActiveMemoryCandidate(scopes, repository);

  beforeEach(() => {
    jest.resetAllMocks();
  });

  it('resolves an active memory from another conversation in the same owned Grimorio', async () => {
    jest
      .mocked(scopes.resolveOwnedConversationScope)
      .mockResolvedValue({ ownerId: 'owner-a', grimorioId: 'grimorio-a' });
    jest.mocked(repository.findOwnedCandidate).mockResolvedValue(candidate());

    await expect(
      useCase.execute({
        ownerId: 'owner-a',
        conversationId: 'current-conversation',
        memoryId: 'living-memory-a',
      }),
    ).resolves.toEqual(candidate());
    expect(repository.findOwnedCandidate).toHaveBeenCalledWith('living-memory-a', {
      ownerId: 'owner-a',
      grimorioId: 'grimorio-a',
    });
  });

  it('does not query memory when the conversation is absent or belongs to another owner', async () => {
    jest.mocked(scopes.resolveOwnedConversationScope).mockResolvedValue(null);

    await expect(
      useCase.execute({
        ownerId: 'owner-b',
        conversationId: 'current-conversation',
        memoryId: 'living-memory-a',
      }),
    ).resolves.toBeNull();
    expect(repository.findOwnedCandidate).not.toHaveBeenCalled();
  });

  it.each(['candidate', 'deleted'] as const)(
    'does not expose a %s memory as selected active context',
    async (status) => {
      jest
        .mocked(scopes.resolveOwnedConversationScope)
        .mockResolvedValue({ ownerId: 'owner-a', grimorioId: 'grimorio-a' });
      jest.mocked(repository.findOwnedCandidate).mockResolvedValue(candidate({ status }));

      await expect(
        useCase.execute({
          ownerId: 'owner-a',
          conversationId: 'current-conversation',
          memoryId: 'living-memory-a',
        }),
      ).resolves.toBeNull();
    },
  );

  it('fails closed when the owned repository lookup is unavailable', async () => {
    jest
      .mocked(scopes.resolveOwnedConversationScope)
      .mockResolvedValue({ ownerId: 'owner-a', grimorioId: 'grimorio-a' });
    jest.mocked(repository.findOwnedCandidate).mockRejectedValue(new Error('unavailable'));

    await expect(
      useCase.execute({
        ownerId: 'owner-a',
        conversationId: 'current-conversation',
        memoryId: 'living-memory-a',
      }),
    ).resolves.toBeNull();
  });

  function candidate(overrides: Partial<EvolutionMemoryCandidate> = {}): EvolutionMemoryCandidate {
    return {
      id: 'living-memory-a',
      ownerId: 'owner-a',
      grimorioId: 'grimorio-a',
      idempotencyKey: 'living-key-a',
      sourceMessageId: 'message-from-another-conversation',
      promptVersion: 'living-memory-assessor-v1.5',
      kind: 'episode',
      status: 'active',
      claim: 'La persona alcanzó un logro importante tras un esfuerzo prolongado.',
      subject: 'user',
      evidence: [],
      explicitness: 'explicit_statement',
      temporalScope: 'durable',
      sensitivity: 'normal',
      validFrom: new Date('2026-08-03T12:00:00.000Z'),
      version: 1,
      createdAt: new Date('2026-08-03T12:00:00.000Z'),
      updatedAt: new Date('2026-08-03T12:00:00.000Z'),
      ...overrides,
    };
  }
});
