import type { AssistantResponse } from '../domain/assistant-response';
import { AssistantResponseNotFoundError } from './conversation.errors';
import type { AssistantResponseRepository } from './ports/assistant-response-repository';
import type { Clock } from './ports/clock';

export class CancelAssistantResponseUseCase {
  constructor(
    private readonly responses: AssistantResponseRepository,
    private readonly clock: Clock,
  ) {}

  async execute(responseId: string, ownerId: string): Promise<AssistantResponse> {
    const response = await this.responses.cancel(responseId, ownerId, this.clock.now());
    if (response === null) {
      throw new AssistantResponseNotFoundError();
    }
    return response;
  }
}
