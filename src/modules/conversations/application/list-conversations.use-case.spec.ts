import { ListConversationsUseCase } from './list-conversations.use-case';
import type { ConversationRepository } from './ports/conversation-repository';

describe('ListConversationsUseCase', () => {
  it('delegates the owner-scoped cursor page without exposing content', async () => {
    const repository: Pick<ConversationRepository, 'listOwnedConversationPage'> = {
      listOwnedConversationPage: jest.fn().mockResolvedValue({ items: [], nextPosition: null }),
    };
    const useCase = new ListConversationsUseCase(repository as ConversationRepository);

    await expect(useCase.execute('owner-a', null, 50)).resolves.toEqual({
      items: [],
      nextPosition: null,
    });
    expect(repository.listOwnedConversationPage).toHaveBeenCalledWith('owner-a', null, 50);
  });
});
