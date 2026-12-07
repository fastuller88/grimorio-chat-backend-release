import type { AssistantResponseRepository } from './ports/assistant-response-repository';
import type { SavedResponseRepository } from './ports/saved-response-repository';
import { AssistantResponseNotFoundError } from './conversation.errors';
import type { SavedResponseState } from './save-assistant-response.use-case';

export class UnsaveAssistantResponseUseCase {
  constructor(
    private readonly responses: AssistantResponseRepository,
    private readonly savedResponses: SavedResponseRepository,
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
    await this.savedResponses.removeOwned(responseId, ownerId);
    return { responseId, conversationId, saved: false, savedAt: null };
  }
}
