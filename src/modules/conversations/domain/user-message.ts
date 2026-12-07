import type { ImageAttachmentMetadata } from './image-attachment';

export interface UserMessage {
  id: string;
  ownerId: string;
  conversationId: string;
  clientMessageId: string;
  role: 'user';
  content: string;
  imageAttachment?: ImageAttachmentMetadata;
  createdAt: Date;
}

export function assertValidMessageContent(content: string, hasImage = false): void {
  const isEmpty = content.length === 0;
  if (
    content.length > 10_000 ||
    (!isEmpty && content.trim().length === 0) ||
    (isEmpty && !hasImage)
  ) {
    throw new Error('Invalid user message content');
  }
}
