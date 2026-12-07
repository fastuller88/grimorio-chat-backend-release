import type {
  ConversationPage,
  ConversationPosition,
  ConversationRepository,
} from './ports/conversation-repository';

export class ListConversationsUseCase {
  constructor(private readonly repository: ConversationRepository) {}

  execute(
    ownerId: string,
    after: ConversationPosition | null,
    limit: number,
  ): Promise<ConversationPage> {
    if (this.repository.listOwnedConversationPage === undefined) {
      throw new Error('Conversation pagination is unavailable');
    }
    return this.repository.listOwnedConversationPage(ownerId, after, limit);
  }
}
