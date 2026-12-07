import { ImageAttachmentNotFoundError } from './image-attachment.errors';
import type { ImageAttachmentRepository } from './ports/image-attachment-repository';
import type { ConversationImageAttachment } from '../domain/image-attachment';

export class GetImageAttachmentUseCase {
  constructor(private readonly attachments: ImageAttachmentRepository) {}

  async execute(
    attachmentId: string,
    conversationId: string,
    ownerId: string,
  ): Promise<ConversationImageAttachment> {
    const attachment = await this.attachments.findOwned(attachmentId, conversationId, ownerId);
    if (attachment === null) throw new ImageAttachmentNotFoundError();
    return attachment;
  }
}
