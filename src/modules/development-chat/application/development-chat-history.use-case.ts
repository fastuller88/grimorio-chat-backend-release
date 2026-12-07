import type {
  OwnedConversationHistoryReader,
  OwnedConversationHistoryTurn,
} from '../../conversations/application/owned-conversation-history-reader';
import { ConversationNotFoundError } from '../../conversations/application/conversation.errors';

export interface DevelopmentConversationSummary {
  id: string;
  createdAt: string;
  preview: string | null;
}

export interface DevelopmentConversationTurn {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  imageAttachment?: { id: string; mediaType: string; byteLength: number };
  createdAt: string;
}

export interface DevelopmentConversationTimeline {
  id: string;
  turns: DevelopmentConversationTurn[];
}

export class DevelopmentChatHistoryUseCase {
  constructor(private readonly history: OwnedConversationHistoryReader) {}

  async list(ownerId: string): Promise<DevelopmentConversationSummary[]> {
    const conversations = await this.history.listOwnedConversations(ownerId, 50);
    return conversations.map((conversation) => ({
      id: conversation.id,
      createdAt: conversation.createdAt.toISOString(),
      preview: conversation.preview,
    }));
  }

  async get(conversationId: string, ownerId: string): Promise<DevelopmentConversationTimeline> {
    const turns = await this.history.readOwnedConversationHistory(conversationId, ownerId);
    if (turns === null) {
      throw new ConversationNotFoundError();
    }
    return { id: conversationId, turns: turns.map((turn) => this.mapTurn(turn)) };
  }

  private mapTurn(turn: OwnedConversationHistoryTurn): DevelopmentConversationTurn {
    return {
      id: turn.turnId,
      role: turn.role,
      content: turn.content,
      ...(turn.imageAttachment === undefined ? {} : { imageAttachment: turn.imageAttachment }),
      createdAt: turn.createdAt.toISOString(),
    };
  }
}
