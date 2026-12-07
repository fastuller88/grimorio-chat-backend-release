import type { AssistantResponse } from '../domain/assistant-response';

export interface AssistantResponseContextEventRecovery {
  recover(response: AssistantResponse): Promise<AssistantResponse>;
}

export class NoopAssistantResponseContextEventRecovery implements AssistantResponseContextEventRecovery {
  recover(response: AssistantResponse): Promise<AssistantResponse> {
    return Promise.resolve(response);
  }
}
