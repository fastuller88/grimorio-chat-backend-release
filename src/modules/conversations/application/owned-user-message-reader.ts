import type { ConversationRepository } from './ports/conversation-repository';
import type { UserMessage } from '../domain/user-message';

export const OWNED_USER_MESSAGE_READER = Symbol('OWNED_USER_MESSAGE_READER');

export interface OwnedUserMessageReference {
  conversationId: string;
  messageId: string;
  content: string;
  imageAttachment?: UserMessage['imageAttachment'];
}

export interface OwnedUserMessageReader {
  findOwnedReference(
    conversationId: string,
    messageId: string,
    ownerId: string,
  ): Promise<OwnedUserMessageReference | null>;
}

export class RepositoryOwnedUserMessageReader implements OwnedUserMessageReader {
  constructor(private readonly repository: ConversationRepository) {}

  async findOwnedReference(
    conversationId: string,
    messageId: string,
    ownerId: string,
  ): Promise<OwnedUserMessageReference | null> {
    const message = await this.repository.findOwnedUserMessageById(
      messageId,
      conversationId,
      ownerId,
    );
    return message === null
      ? null
      : {
          conversationId: message.conversationId,
          messageId: message.id,
          content: message.content,
          ...(message.imageAttachment === undefined
            ? {}
            : { imageAttachment: message.imageAttachment }),
        };
  }
}
