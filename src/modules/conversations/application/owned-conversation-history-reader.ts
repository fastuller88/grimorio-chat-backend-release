import type { AssistantResponseRepository } from './ports/assistant-response-repository';
import type { ConversationRepository } from './ports/conversation-repository';
import type { UserMessage } from '../domain/user-message';

export const OWNED_CONVERSATION_HISTORY_READER = Symbol('OWNED_CONVERSATION_HISTORY_READER');

export interface OwnedConversationHistoryTurn {
  turnId: string;
  sourceUserMessageId: string;
  role: 'user' | 'assistant';
  content: string;
  imageAttachment?: UserMessage['imageAttachment'];
  /** @deprecated Use sourceUserMessageId for response linkage. */
  sourceMessageId: string;
  createdAt: Date;
}

export interface OwnedConversationHistoryReader {
  listOwnedConversations(
    ownerId: string,
    limit: number,
  ): Promise<
    Array<{
      id: string;
      createdAt: Date;
      preview: string | null;
    }>
  >;
  readOwnedConversationHistory(
    conversationId: string,
    ownerId: string,
    options?: { asOf?: Date; maximumSourceMessages?: number },
  ): Promise<OwnedConversationHistoryTurn[] | null>;
  readOwnedPreviousConversationHistory(
    currentConversationId: string,
    ownerId: string,
    options: { asOf: Date; maximumSourceMessages?: number },
  ): Promise<OwnedPreviousConversationHistory | null>;
}

export interface OwnedConversationSummary {
  id: string;
  createdAt: Date;
  preview: string | null;
}

export interface OwnedPreviousConversationHistory {
  conversationId: string;
  turns: readonly OwnedConversationHistoryTurn[];
}

export class RepositoryOwnedConversationHistoryReader implements OwnedConversationHistoryReader {
  constructor(
    private readonly conversations: ConversationRepository,
    private readonly responses: AssistantResponseRepository,
  ) {}

  async listOwnedConversations(
    ownerId: string,
    limit: number,
  ): Promise<OwnedConversationSummary[]> {
    const conversations = await this.conversations.listOwnedConversations(ownerId, limit);
    return Promise.all(
      conversations.map(async (conversation) => {
        const firstPage = await this.conversations.listOwnedMessages(
          conversation.id,
          ownerId,
          null,
          1,
        );
        return {
          id: conversation.id,
          createdAt: conversation.createdAt,
          preview:
            firstPage.items[0] === undefined
              ? null
              : firstPage.items[0].content.length > 0
                ? firstPage.items[0].content.slice(0, 80)
                : firstPage.items[0].imageAttachment === undefined
                  ? null
                  : 'Imagen adjunta',
        };
      }),
    );
  }

  async readOwnedConversationHistory(
    conversationId: string,
    ownerId: string,
    options: { asOf?: Date; maximumSourceMessages?: number } = {},
  ): Promise<OwnedConversationHistoryTurn[] | null> {
    const conversation = await this.conversations.findOwnedById(conversationId, ownerId);
    if (conversation === null) {
      return null;
    }
    return this.readHistory(conversationId, ownerId, options);
  }

  async readOwnedPreviousConversationHistory(
    currentConversationId: string,
    ownerId: string,
    options: { asOf: Date; maximumSourceMessages?: number },
  ): Promise<OwnedPreviousConversationHistory | null> {
    const current = await this.conversations.findOwnedById(currentConversationId, ownerId);
    if (current === null) return null;
    const candidates = await this.conversations.listOwnedConversations(ownerId, 100);
    const previous = candidates.find(
      (candidate) =>
        candidate.id !== current.id &&
        sameGrimorioScope(candidate.grimorioId, current.grimorioId) &&
        (candidate.updatedAt ?? candidate.createdAt) <= options.asOf,
    );
    if (previous === undefined) return null;
    const turns = await this.readHistory(previous.id, ownerId, options);
    return turns === null
      ? null
      : Object.freeze({
          conversationId: previous.id,
          turns: Object.freeze(turns),
        });
  }

  private async readHistory(
    conversationId: string,
    ownerId: string,
    options: { asOf?: Date; maximumSourceMessages?: number },
  ): Promise<OwnedConversationHistoryTurn[]> {
    const messages = await this.conversations.listRecentOwnedMessages(
      conversationId,
      ownerId,
      options.maximumSourceMessages ?? 100,
      options.asOf,
    );
    const responses = await this.responses.listCompletedOwnedByConversation(
      conversationId,
      ownerId,
      messages.map((message) => message.id),
      options.asOf,
    );
    const responseBySource = new Map(
      responses.map((response) => [response.sourceMessageId, response]),
    );
    return messages.flatMap((message) => {
      const turns: OwnedConversationHistoryTurn[] = [
        {
          turnId: message.id,
          sourceUserMessageId: message.id,
          role: 'user',
          content: message.content,
          ...(message.imageAttachment === undefined
            ? {}
            : { imageAttachment: message.imageAttachment }),
          sourceMessageId: message.id,
          createdAt: message.createdAt,
        },
      ];
      const response = responseBySource.get(message.id);
      if (response !== undefined) {
        turns.push({
          turnId: response.id,
          sourceUserMessageId: message.id,
          role: 'assistant',
          content: response.content,
          sourceMessageId: message.id,
          createdAt: response.finishedAt ?? response.createdAt,
        });
      }
      return turns;
    });
  }
}

function sameGrimorioScope(left: string | undefined, right: string | undefined): boolean {
  return left === right;
}
