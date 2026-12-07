import type { AssistantResponse } from '../domain/assistant-response';

export interface AssistantResponseCompletionObserver {
  observeCompleted(response: AssistantResponse): Promise<void>;
}

export class NoopAssistantResponseCompletionObserver implements AssistantResponseCompletionObserver {
  observeCompleted(): Promise<void> {
    return Promise.resolve();
  }
}
