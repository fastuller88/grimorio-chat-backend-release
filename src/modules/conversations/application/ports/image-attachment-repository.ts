import type { ConversationImageAttachment } from '../../domain/image-attachment';

export const IMAGE_ATTACHMENT_REPOSITORY = Symbol('IMAGE_ATTACHMENT_REPOSITORY');

export type CreateImageAttachmentResult =
  | { outcome: 'created'; attachment: ConversationImageAttachment }
  | { outcome: 'existing'; attachment: ConversationImageAttachment }
  | { outcome: 'conflict' };

export interface ImageAttachmentRepository {
  create(attachment: ConversationImageAttachment): Promise<CreateImageAttachmentResult>;
  findOwned(
    attachmentId: string,
    conversationId: string,
    ownerId: string,
  ): Promise<ConversationImageAttachment | null>;
}
