import { RepositoryActiveConversationMemoryReader } from './active-conversation-memory-reader';
import type { MemoryEvolutionRepository } from './memory-evolution-repository.port';
import type { RelatedMemoryCandidate } from '../domain/memory-evolution';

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
  id: string,
  overrides: Partial<RelatedMemoryCandidate> = {},
): RelatedMemoryCandidate => ({
  id,
  ...scope,
  kind: 'preference',
  status: 'active',
  claim: 'Prefiere respuestas con aire y pausas naturales.',
  temporalScope: 'durable',
  evidenceMessageIds: [`source-${id}`],
  independentOccurrenceCount: 1,
  ...overrides,
});

function reader(
  pool: readonly RelatedMemoryCandidate[],
  related: readonly RelatedMemoryCandidate[],
): RepositoryActiveConversationMemoryReader {
  const repository: Pick<MemoryEvolutionRepository, 'listEligibleRelatedCandidates'> = {
    listEligibleRelatedCandidates: jest
      .fn()
      .mockResolvedValue({ items: pool, poolTruncated: false }),
  };
  return new RepositoryActiveConversationMemoryReader(
    scopes(jest.fn().mockResolvedValue(scope)),
    repository as MemoryEvolutionRepository,
    {
      select: jest.fn().mockResolvedValue({
        items: related,
        outcome: related.length ? 'selected' : 'none',
        reasonCode: 'synthetic',
        consideredCount: related.length,
        excludedCount: 0,
        consideredIds: related.map(({ id }) => id),
        excluded: [],
        poolTruncated: false,
      }),
    },
    () => new Date('2026-07-23T00:00:00.000Z'),
  );
}

describe('RepositoryActiveConversationMemoryReader', () => {
  it('keeps active conversation conventions and relevant active memories, capped and deduplicated', async () => {
    const style = candidate('style', { kind: 'conversation_convention' });
    const jazz = candidate('jazz', {
      kind: 'episode',
      claim: 'El jazz es una referencia significativa.',
    });
    const result = await reader([style, jazz], [jazz]).readRelevant({
      ownerId: 'owner-a',
      conversationId: 'conversation-a',
      currentMessageId: 'message-a',
      currentMessage: 'Hoy volví a escuchar jazz.',
    });

    expect(result).toEqual([
      expect.objectContaining({ id: 'style', kind: 'confirmed_preference' }),
      expect.objectContaining({ id: 'jazz', kind: 'episodic' }),
    ]);
  });

  it('never injects candidates that are not active and fails open on lookup failure', async () => {
    const inactive = candidate('candidate-only', { status: 'candidate' });
    await expect(
      reader([inactive], [inactive]).readRelevant({
        ownerId: 'owner-a',
        conversationId: 'conversation-a',
        currentMessageId: 'message-a',
        currentMessage: 'Hola.',
      }),
    ).resolves.toEqual([]);

    const failing = new RepositoryActiveConversationMemoryReader(
      scopes(jest.fn().mockRejectedValue(new Error('private failure'))),
      {} as MemoryEvolutionRepository,
      {} as never,
    );
    await expect(
      failing.readRelevant({
        ownerId: 'owner-a',
        conversationId: 'conversation-a',
        currentMessageId: 'message-a',
        currentMessage: 'Hola.',
      }),
    ).resolves.toEqual([]);
  });
});
