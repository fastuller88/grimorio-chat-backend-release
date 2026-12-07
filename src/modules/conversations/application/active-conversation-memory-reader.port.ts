export const ACTIVE_CONVERSATION_MEMORY_READER = Symbol('ACTIVE_CONVERSATION_MEMORY_READER');

export type ActiveConversationMemoryKind =
  'confirmed_fact' | 'confirmed_preference' | 'episodic' | 'symbolic';

export interface ActiveConversationMemory {
  readonly id: string;
  readonly ownerId: string;
  readonly kind: ActiveConversationMemoryKind;
  readonly content: string;
  readonly sourceMessageIds: readonly string[];
  readonly version: number;
}

export interface ActiveConversationMemoryReader {
  readRelevant(input: {
    readonly ownerId: string;
    readonly conversationId: string;
    readonly currentMessageId: string;
    readonly currentMessage: string;
  }): Promise<readonly ActiveConversationMemory[]>;
}

export class NoopActiveConversationMemoryReader implements ActiveConversationMemoryReader {
  readRelevant(): Promise<readonly ActiveConversationMemory[]> {
    return Promise.resolve([]);
  }
}
