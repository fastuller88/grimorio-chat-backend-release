import type { AssistantResponseUsage } from '../domain/assistant-response';
import type { AssistantResponseRepository } from './ports/assistant-response-repository';
import type { ConversationRepository } from './ports/conversation-repository';

export const OWNED_CONVERSATION_USAGE_READER = Symbol('OWNED_CONVERSATION_USAGE_READER');

export interface OwnedConversationUsageItem {
  responseId: string;
  completedAt: Date;
  usage: AssistantResponseUsage;
}

export interface OwnedConversationUsageReader {
  readRecentOwnedConversationUsage(
    conversationId: string,
    ownerId: string,
    limit: number,
  ): Promise<OwnedConversationUsageItem[] | null>;
}

export class RepositoryOwnedConversationUsageReader implements OwnedConversationUsageReader {
  constructor(
    private readonly conversations: ConversationRepository,
    private readonly responses: AssistantResponseRepository,
  ) {}

  async readRecentOwnedConversationUsage(
    conversationId: string,
    ownerId: string,
    limit: number,
  ): Promise<OwnedConversationUsageItem[] | null> {
    const conversation = await this.conversations.findOwnedById(conversationId, ownerId);
    if (conversation === null) {
      return null;
    }
    const messages = await this.conversations.listRecentOwnedMessages(
      conversationId,
      ownerId,
      limit,
    );
    const responses = await this.responses.listCompletedOwnedByConversation(
      conversationId,
      ownerId,
      messages.map((message) => message.id),
    );
    return responses.flatMap((response) =>
      response.usage === null
        ? []
        : [
            {
              responseId: response.id,
              completedAt: response.finishedAt ?? response.createdAt,
              usage: response.usage,
            },
          ],
    );
  }
}
