import type { Conversation } from '../domain/conversation';
import { ConversationNotFoundError } from './conversation.errors';
import type { ConversationRepository } from './ports/conversation-repository';

export class GetConversationUseCase {
  constructor(private readonly repository: ConversationRepository) {}

  async execute(conversationId: string, ownerId: string): Promise<Conversation> {
    const conversation = await this.repository.findOwnedById(conversationId, ownerId);
    if (conversation === null) {
      throw new ConversationNotFoundError();
    }
    return conversation;
  }
}
