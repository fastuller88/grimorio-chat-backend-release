import type { Clock } from './ports/clock';
import type { AssistantResponseRepository } from './ports/assistant-response-repository';
import type { SavedResponseRepository } from './ports/saved-response-repository';
import {
  AssistantResponseNotCompletedError,
  AssistantResponseNotFoundError,
} from './conversation.errors';

export interface SavedResponseState {
  responseId: string;
  conversationId: string;
  saved: boolean;
  savedAt: Date | null;
}

export class SaveAssistantResponseUseCase {
  constructor(
    private readonly responses: AssistantResponseRepository,
    private readonly savedResponses: SavedResponseRepository,
    private readonly clock: Clock,
  ) {}

  async execute(
    ownerId: string,
    conversationId: string,
    responseId: string,
  ): Promise<SavedResponseState> {
    const response = await this.responses.findOwnedById(responseId, ownerId);
    if (response === null || response.conversationId !== conversationId) {
      throw new AssistantResponseNotFoundError();
    }
    if (response.status !== 'completed' || response.content.trim().length === 0) {
      throw new AssistantResponseNotCompletedError();
    }
    const saved = await this.savedResponses.save({
      ownerId,
      conversationId,
      responseId,
      savedAt: this.clock.now(),
    });
    return { responseId, conversationId, saved: true, savedAt: saved.savedAt };
  }
}
