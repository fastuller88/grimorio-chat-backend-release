export const MEMORY_SOURCE_READER = Symbol('MEMORY_SOURCE_READER');

export interface MemorySourceReference {
  conversationId: string;
  messageId: string;
}

export interface MemorySourceReader {
  findOwnedReference(
    conversationId: string,
    messageId: string,
    ownerId: string,
  ): Promise<MemorySourceReference | null>;
}
