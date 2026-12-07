import type { EvolutionMemoryCandidate } from '../evolution/domain/memory-evolution';
import type { MemoryEvolutionRepository } from '../evolution/application/memory-evolution-repository.port';
import { CompositeMemoryContextQuery } from './composite-memory-context-query';
import type { MemoryContextQueryInput, MemoryContextRecord } from './memory-context-query.port';

const input: MemoryContextQueryInput = {
  ownerId: 'owner-a',
  conversationId: 'conversation-new',
  asOf: new Date('2026-07-29T18:00:00.000Z'),
  currentSourceMessageId: 'message-current',
  limit: 100,
};

describe('CompositeMemoryContextQuery', () => {
  it('adds only active living memories from the exact owner and Grimorio scope', async () => {
    const listOwnedActiveForContext = jest.fn().mockResolvedValue([livingMemory()]);
    const query = new CompositeMemoryContextQuery(
      { readOwned: () => Promise.resolve([canonicalMemory()]) },
      {
        resolveDefaultOwnerScope: jest.fn(),
        resolveOwnedConversationScope: jest.fn().mockResolvedValue({
          ownerId: 'owner-a',
          grimorioId: 'grimorio-a',
        }),
      },
      { listOwnedActiveForContext } as unknown as MemoryEvolutionRepository,
    );

    await expect(query.readOwned(input)).resolves.toEqual([
      expect.objectContaining({
        id: 'living-memory-a',
        status: 'confirmed',
        kind: 'episode',
        content: 'Participó en su primer campeonato y se sintió emocionada y nerviosa.',
        confidence: 0.8,
        sources: [
          {
            conversationId: 'conversation-old',
            messageId: 'message-old',
            role: 'origin',
          },
        ],
      }),
      expect.objectContaining({ id: 'canonical-memory-a' }),
    ]);
    expect(listOwnedActiveForContext).toHaveBeenCalledWith({
      scope: { ownerId: 'owner-a', grimorioId: 'grimorio-a' },
      asOf: input.asOf,
      currentSourceMessageId: 'message-current',
      limit: 100,
    });
  });

  it('fails closed to canonical owner-scoped memory when lineage resolution or evolution fails', async () => {
    const canonical = [canonicalMemory()];
    const unresolved = new CompositeMemoryContextQuery(
      { readOwned: () => Promise.resolve(canonical) },
      {
        resolveDefaultOwnerScope: jest.fn(),
        resolveOwnedConversationScope: jest.fn().mockResolvedValue(null),
      },
      { listOwnedActiveForContext: jest.fn() } as unknown as MemoryEvolutionRepository,
    );
    await expect(unresolved.readOwned(input)).resolves.toEqual(canonical);

    const failed = new CompositeMemoryContextQuery(
      { readOwned: () => Promise.resolve(canonical) },
      {
        resolveDefaultOwnerScope: jest.fn(),
        resolveOwnedConversationScope: jest.fn().mockRejectedValue(new Error('unavailable')),
      },
      { listOwnedActiveForContext: jest.fn() } as unknown as MemoryEvolutionRepository,
    );
    await expect(failed.readOwned(input)).resolves.toEqual(canonical);
  });

  it('preserves the global query limit and deterministic recency ordering', async () => {
    const query = new CompositeMemoryContextQuery(
      { readOwned: () => Promise.resolve([canonicalMemory()]) },
      {
        resolveDefaultOwnerScope: jest.fn(),
        resolveOwnedConversationScope: jest.fn().mockResolvedValue({
          ownerId: 'owner-a',
          grimorioId: 'grimorio-a',
        }),
      },
      {
        listOwnedActiveForContext: () =>
          Promise.resolve([
            livingMemory({
              id: 'living-memory-b',
              updatedAt: new Date('2026-07-29T16:00:00.000Z'),
            }),
          ]),
      } as unknown as MemoryEvolutionRepository,
    );

    await expect(query.readOwned({ ...input, limit: 1 })).resolves.toMatchObject([
      { id: 'living-memory-b' },
    ]);
  });
});

function canonicalMemory(): MemoryContextRecord {
  return {
    id: 'canonical-memory-a',
    status: 'confirmed',
    kind: 'fact',
    content: 'Su cumpleaños es el 29 de enero.',
    confidence: 1,
    sources: [
      {
        conversationId: 'conversation-old',
        messageId: 'canonical-message',
        role: 'origin',
      },
    ],
    version: 2,
    createdAt: new Date('2026-07-29T14:00:00.000Z'),
    updatedAt: new Date('2026-07-29T14:00:00.000Z'),
  };
}

function livingMemory(overrides: Partial<EvolutionMemoryCandidate> = {}): EvolutionMemoryCandidate {
  return {
    id: 'living-memory-a',
    ownerId: 'owner-a',
    grimorioId: 'grimorio-a',
    idempotencyKey: 'living-key-a',
    sourceMessageId: 'message-old',
    promptVersion: 'living-memory-assessor-v1',
    kind: 'episode',
    status: 'active',
    claim: 'Participó en su primer campeonato y se sintió emocionada y nerviosa.',
    subject: 'user',
    evidence: [
      {
        ownerId: 'owner-a',
        grimorioId: 'grimorio-a',
        conversationId: 'conversation-old',
        messageId: 'message-old',
        role: 'user',
        observedAt: '2026-07-29T15:00:00.000Z',
      },
    ],
    explicitness: 'explicit_statement',
    temporalScope: 'durable',
    sensitivity: 'normal',
    validFrom: new Date('2026-07-29T15:00:00.000Z'),
    version: 2,
    createdAt: new Date('2026-07-29T15:00:00.000Z'),
    updatedAt: new Date('2026-07-29T15:00:00.000Z'),
    ...overrides,
  };
}
