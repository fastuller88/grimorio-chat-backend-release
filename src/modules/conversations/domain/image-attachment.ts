export type ImageAttachmentMediaType = 'image/jpeg' | 'image/png' | 'image/webp';

export interface ImageAttachmentMetadata {
  id: string;
  mediaType: ImageAttachmentMediaType;
  byteLength: number;
}

export interface ConversationImageAttachment extends ImageAttachmentMetadata {
  ownerId: string;
  conversationId: string;
  clientAttachmentId: string;
  sha256: string;
  bytes: Buffer;
  createdAt: Date;
}
