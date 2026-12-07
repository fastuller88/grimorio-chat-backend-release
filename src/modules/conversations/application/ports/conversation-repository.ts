import type { Conversation } from '../../domain/conversation';
import type { UserMessage } from '../../domain/user-message';

export const CONVERSATION_REPOSITORY = Symbol('CONVERSATION_REPOSITORY');

export interface MessagePosition {
  createdAt: Date;
  id: string;
}

export interface ConversationPosition {
  updatedAt: Date;
  id: string;
}

export interface ConversationPage {
  items: Conversation[];
  nextPosition: ConversationPosition | null;
}

export interface MessagePage {
  items: UserMessage[];
  nextPosition: MessagePosition | null;
}

export type AppendUserMessageResult =
  | { outcome: 'created'; message: UserMessage }
  | { outcome: 'existing'; message: UserMessage }
  | { outcome: 'conflict' };

export interface CanonicalConversationRepository {
  findOrCreateCanonical(conversation: Conversation): Promise<Conversation>;
}

export interface ConversationRepository {
  create(conversation: Conversation): Promise<void>;
  listOwnedConversations(ownerId: string, limit: number): Promise<Conversation[]>;
  listOwnedConversationPage?(
    ownerId: string,
    after: ConversationPosition | null,
    limit: number,
  ): Promise<ConversationPage>;
  findOwnedById(conversationId: string, ownerId: string): Promise<Conversation | null>;
  assignOwnedGrimorioIfMissing?(
    conversationId: string,
    ownerId: string,
    grimorioId: string,
  ): Promise<Conversation | null>;
  appendUserMessage(message: UserMessage): Promise<AppendUserMessageResult>;
  touchOwnedConversation?(conversationId: string, ownerId: string, updatedAt: Date): Promise<void>;
  findLatestOwnedUserMessage(conversationId: string, ownerId: string): Promise<UserMessage | null>;
  findOwnedUserMessageById(
    messageId: string,
    conversationId: string,
    ownerId: string,
  ): Promise<UserMessage | null>;
  listOwnedMessages(
    conversationId: string,
    ownerId: string,
    after: MessagePosition | null,
    limit: number,
  ): Promise<MessagePage>;
  listRecentOwnedMessages(
    conversationId: string,
    ownerId: string,
    limit: number,
    asOf?: Date,
  ): Promise<UserMessage[]>;
}
