import { ConversationNotFoundError } from './conversation.errors';
import { DeleteOwnedConversationUseCase } from './delete-owned-conversation.use-case';
import type { OwnedConversationDeletionPort } from './ports/owned-conversation-deletion.port';

describe('DeleteOwnedConversationUseCase', () => {
  const deletedAt = new Date('2026-07-19T12:00:00.000Z');

  it('passes the explicit owner and deletion time to the cleanup port', async () => {
    const deletion: OwnedConversationDeletionPort = {
      deleteOwnedConversation: jest.fn().mockResolvedValue('deleted'),
    };
    const useCase = new DeleteOwnedConversationUseCase(deletion, { now: () => deletedAt });

    await expect(useCase.execute('conversation-1', 'owner-a')).resolves.toBeUndefined();
    expect(deletion.deleteOwnedConversation).toHaveBeenCalledWith(
      'conversation-1',
      'owner-a',
      deletedAt,
    );
  });

  it('keeps absent and foreign conversations non-enumerating', async () => {
    const deletion: OwnedConversationDeletionPort = {
      deleteOwnedConversation: jest.fn().mockResolvedValue('not_found'),
    };
    const useCase = new DeleteOwnedConversationUseCase(deletion, { now: () => deletedAt });

    await expect(useCase.execute('conversation-1', 'foreign-owner')).rejects.toBeInstanceOf(
      ConversationNotFoundError,
    );
  });
});
