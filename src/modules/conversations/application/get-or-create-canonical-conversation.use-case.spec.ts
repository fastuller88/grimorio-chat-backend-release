import type { Conversation } from '../domain/conversation';
import type { GrimorioScopeResolverPort } from './grimorio-scope-resolver.port';
import { GetOrCreateCanonicalConversationUseCase } from './get-or-create-canonical-conversation.use-case';
import type { Clock } from './ports/clock';
import type { CanonicalConversationRepository } from './ports/conversation-repository';
import type { IdGenerator } from './ports/id-generator';

describe('GetOrCreateCanonicalConversationUseCase', () => {
  it('requests one canonical conversation in the explicit owner scope', async () => {
    const persisted: Conversation = {
      id: '10000000-0000-4000-8000-000000000001',
      ownerId: 'owner-a',
      grimorioId: '20000000-0000-4000-8000-000000000001',
      isCanonical: true,
      createdAt: new Date('2026-08-04T10:00:00.000Z'),
      updatedAt: new Date('2026-08-04T10:00:00.000Z'),
    };
    const findOrCreateCanonical = jest.fn().mockResolvedValue(persisted);
    const repository: CanonicalConversationRepository = { findOrCreateCanonical };
    const ids: IdGenerator = { generate: () => persisted.id };
    const clock: Clock = { now: () => persisted.createdAt };
    const scopes = {
      resolveDefaultOwnerScope: jest.fn().mockResolvedValue({
        ownerId: 'owner-a',
        grimorioId: persisted.grimorioId,
      }),
    } as unknown as GrimorioScopeResolverPort;

    const result = await new GetOrCreateCanonicalConversationUseCase(
      repository,
      ids,
      clock,
      scopes,
    ).execute('owner-a');

    expect(scopes.resolveDefaultOwnerScope).toHaveBeenCalledWith('owner-a');
    expect(findOrCreateCanonical).toHaveBeenCalledWith(persisted);
    expect(result).toBe(persisted);
  });
});
