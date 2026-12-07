import type { GrimorioScopeResolverPort } from '../../../conversations/application/grimorio-scope-resolver.port';
import type { EvolutionMemoryCandidate, MemoryScope } from '../domain/memory-evolution';
import type { MemoryEvolutionRepository } from './memory-evolution-repository.port';
import { ListConversationMemoryCandidates } from './list-conversation-memory-candidates';

describe('ListConversationMemoryCandidates', () => {
  const now = new Date('2026-07-30T15:00:00.000Z');
  const scope: MemoryScope = {
    ownerId: 'owner-a',
    grimorioId: 'grimorio-a',
  };

  it('asks the repository for memories evidenced by the selected conversation', async () => {
    const candidate = memoryCandidate();
    const listEligibleRelatedCandidates = jest.fn().mockResolvedValue({
      items: [
        {
          id: candidate.id,
          ...scope,
          kind: candidate.kind,
          status: candidate.status,
          claim: candidate.claim,
          temporalScope: candidate.temporalScope,
          evidenceMessageIds: ['message-a'],
          independentOccurrenceCount: 1,
        },
      ],
      poolTruncated: false,
    });
    const findOwnedCandidate = jest.fn().mockResolvedValue(candidate);
    const useCase = new ListConversationMemoryCandidates(
      {
        resolveOwnedConversationScope: jest.fn().mockResolvedValue(scope),
      } as unknown as GrimorioScopeResolverPort,
      {
        listEligibleRelatedCandidates,
        findOwnedCandidate,
      } as unknown as MemoryEvolutionRepository,
      () => now,
    );

    await expect(
      useCase.execute({
        ownerId: scope.ownerId,
        conversationId: 'conversation-a',
      }),
    ).resolves.toEqual([candidate]);
    expect(listEligibleRelatedCandidates).toHaveBeenCalledWith(scope, now, 20, 'conversation-a');
    expect(findOwnedCandidate).toHaveBeenCalledWith(candidate.id, scope);
  });

  it('does not query memories when the conversation is absent or foreign', async () => {
    const listEligibleRelatedCandidates = jest.fn();
    const useCase = new ListConversationMemoryCandidates(
      {
        resolveOwnedConversationScope: jest.fn().mockResolvedValue(null),
      } as unknown as GrimorioScopeResolverPort,
      {
        listEligibleRelatedCandidates,
      } as unknown as MemoryEvolutionRepository,
      () => now,
    );

    await expect(
      useCase.execute({
        ownerId: scope.ownerId,
        conversationId: 'conversation-foreign',
      }),
    ).resolves.toBeNull();
    expect(listEligibleRelatedCandidates).not.toHaveBeenCalled();
  });
});

function memoryCandidate(): EvolutionMemoryCandidate {
  return {
    id: 'memory-a',
    ...{
      ownerId: 'owner-a',
      grimorioId: 'grimorio-a',
    },
    idempotencyKey: 'memory-a-key',
    sourceMessageId: 'message-a',
    promptVersion: 'living-memory-assessor-v1.5',
    kind: 'episode',
    status: 'active',
    claim: 'A synthetic narrated experience',
    subject: 'user',
    evidence: [
      {
        ownerId: 'owner-a',
        grimorioId: 'grimorio-a',
        conversationId: 'conversation-a',
        messageId: 'message-a',
        role: 'user',
        observedAt: '2026-07-30T14:00:00.000Z',
      },
    ],
    explicitness: 'explicit_statement',
    temporalScope: 'durable',
    sensitivity: 'normal',
    validFrom: new Date('2026-07-30T14:00:00.000Z'),
    version: 1,
    createdAt: new Date('2026-07-30T14:00:00.000Z'),
    updatedAt: new Date('2026-07-30T14:00:00.000Z'),
  };
}
