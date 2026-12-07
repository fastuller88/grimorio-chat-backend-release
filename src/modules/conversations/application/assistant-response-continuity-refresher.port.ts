export interface AssistantResponseContinuityRefresher {
  refreshCompleted(input: {
    readonly ownerId: string;
    readonly conversationId: string;
    readonly completedResponseId: string;
    readonly completedAt: Date;
  }): Promise<void>;
}

export class NoopAssistantResponseContinuityRefresher implements AssistantResponseContinuityRefresher {
  refreshCompleted(): Promise<void> {
    return Promise.resolve();
  }
}
