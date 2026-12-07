import { createHash } from 'node:crypto';

import type {
  ConversationImageAttachment,
  ImageAttachmentMediaType,
} from '../domain/image-attachment';
import { ConversationNotFoundError } from './conversation.errors';
import { ImageAttachmentIdempotencyConflictError } from './image-attachment.errors';
import type { Clock } from './ports/clock';
import type { ConversationRepository } from './ports/conversation-repository';
import type { IdGenerator } from './ports/id-generator';
import type { ImageAttachmentRepository } from './ports/image-attachment-repository';

export interface CreateImageAttachmentInput {
  ownerId: string;
  conversationId: string;
  clientAttachmentId: string;
  mediaType: ImageAttachmentMediaType;
  bytes: Buffer;
}

export class CreateImageAttachmentUseCase {
  constructor(
    private readonly conversations: ConversationRepository,
    private readonly attachments: ImageAttachmentRepository,
    private readonly ids: IdGenerator,
    private readonly clock: Clock,
  ) {}

  async execute(input: CreateImageAttachmentInput): Promise<{
    created: boolean;
    attachment: ConversationImageAttachment;
  }> {
    const conversation = await this.conversations.findOwnedById(
      input.conversationId,
      input.ownerId,
    );
    if (conversation === null) throw new ConversationNotFoundError();
    const attachment: ConversationImageAttachment = {
      id: this.ids.generate(),
      ownerId: input.ownerId,
      conversationId: input.conversationId,
      clientAttachmentId: input.clientAttachmentId,
      mediaType: input.mediaType,
      byteLength: input.bytes.length,
      sha256: createHash('sha256').update(input.bytes).digest('hex'),
      bytes: Buffer.from(input.bytes),
      createdAt: this.clock.now(),
    };
    let result;
    try {
      result = await this.attachments.create(attachment);
    } finally {
      input.bytes.fill(0);
      attachment.bytes.fill(0);
    }
    if (result.outcome === 'conflict') throw new ImageAttachmentIdempotencyConflictError();
    return { created: result.outcome === 'created', attachment: result.attachment };
  }
}
