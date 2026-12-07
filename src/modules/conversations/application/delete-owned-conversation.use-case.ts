import { ConversationNotFoundError } from './conversation.errors';
import type { Clock } from './ports/clock';
import type { OwnedConversationDeletionPort } from './ports/owned-conversation-deletion.port';

export class DeleteOwnedConversationUseCase {
  constructor(
    private readonly deletion: OwnedConversationDeletionPort,
    private readonly clock: Clock,
  ) {}

  async execute(conversationId: string, ownerId: string): Promise<void> {
    const result = await this.deletion.deleteOwnedConversation(
      conversationId,
      ownerId,
      this.clock.now(),
    );
    if (result === 'not_found') {
      throw new ConversationNotFoundError();
    }
  }
}
