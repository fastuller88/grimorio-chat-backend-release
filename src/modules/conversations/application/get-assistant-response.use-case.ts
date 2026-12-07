import type { AssistantResponse } from '../domain/assistant-response';
import { AssistantResponseNotFoundError } from './conversation.errors';
import type { AssistantResponseRepository } from './ports/assistant-response-repository';
import type { SavedResponseRepository } from './ports/saved-response-repository';
import {
  NoopAssistantResponseContextEventRecovery,
  type AssistantResponseContextEventRecovery,
} from './assistant-response-context-event-recovery.port';

export class GetAssistantResponseUseCase {
  constructor(
    private readonly responses: AssistantResponseRepository,
    private readonly contextEvents: AssistantResponseContextEventRecovery = new NoopAssistantResponseContextEventRecovery(),
    private readonly savedResponses?: SavedResponseRepository,
  ) {}

  async execute(
    responseId: string,
    ownerId: string,
  ): Promise<AssistantResponse & { saved?: boolean }> {
    const response = await this.responses.findOwnedById(responseId, ownerId);
    if (response === null) {
      throw new AssistantResponseNotFoundError();
    }
    const [recovered, saved] = await Promise.all([
      this.contextEvents.recover(response),
      this.savedResponses?.isOwnedSaved(responseId, ownerId) ?? false,
    ]);
    return { ...recovered, saved };
  }
}
