import { ConversationNotFoundError } from './conversation.errors';
import {
  type ConversationRepository,
  type MessagePage,
  type MessagePosition,
} from './ports/conversation-repository';

export interface ListMessagesInput {
  conversationId: string;
  ownerId: string;
  after: MessagePosition | null;
  limit: number;
}

export class ListMessagesUseCase {
  constructor(private readonly repository: ConversationRepository) {}

  async execute(input: ListMessagesInput): Promise<MessagePage> {
    const conversation = await this.repository.findOwnedById(input.conversationId, input.ownerId);
    if (conversation === null) {
      throw new ConversationNotFoundError();
    }
    return this.repository.listOwnedMessages(
      input.conversationId,
      input.ownerId,
      input.after,
      input.limit,
    );
  }
}
