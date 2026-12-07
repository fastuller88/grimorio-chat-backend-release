import type { OwnedUserMessageReader } from '../../../conversations/application/owned-user-message-reader';
import type {
  MemorySourceReader,
  MemorySourceReference,
} from '../../application/ports/memory-source-reader';

export class ConversationMemorySourceReader implements MemorySourceReader {
  constructor(private readonly messages: OwnedUserMessageReader) {}

  findOwnedReference(
    conversationId: string,
    messageId: string,
    ownerId: string,
  ): Promise<MemorySourceReference | null> {
    return this.messages.findOwnedReference(conversationId, messageId, ownerId);
  }
}
