import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';

import type { ImageAttachmentRepository } from '../../application/ports/image-attachment-repository';
import type { CreateImageAttachmentResult } from '../../application/ports/image-attachment-repository';
import type { ConversationImageAttachment } from '../../domain/image-attachment';
import { ImageAttachmentDocument } from './image-attachment.schema';

@Injectable()
export class MongooseImageAttachmentRepository implements ImageAttachmentRepository {
  constructor(
    @InjectModel(ImageAttachmentDocument.name)
    private readonly attachments: Model<ImageAttachmentDocument>,
  ) {}

  async create(attachment: ConversationImageAttachment): Promise<CreateImageAttachmentResult> {
    try {
      const document = await this.attachments.create(this.toDocument(attachment));
      return { outcome: 'created', attachment: this.map(document, attachment.bytes) };
    } catch (error: unknown) {
      if (!this.isDuplicateKeyError(error)) throw error;
      const existing = await this.attachments
        .findOne({ ownerId: attachment.ownerId, clientAttachmentId: attachment.clientAttachmentId })
        .select('+bytes')
        .exec();
      if (
        existing === null ||
        existing.conversationId !== attachment.conversationId ||
        existing.mediaType !== attachment.mediaType ||
        existing.byteLength !== attachment.byteLength ||
        existing.sha256 !== attachment.sha256
      ) {
        return { outcome: 'conflict' };
      }
      return { outcome: 'existing', attachment: this.map(existing) };
    }
  }

  async findOwned(
    attachmentId: string,
    conversationId: string,
    ownerId: string,
  ): Promise<ConversationImageAttachment | null> {
    const document = await this.attachments
      .findOne({ _id: attachmentId, conversationId, ownerId })
      .select('+bytes')
      .exec();
    return document === null ? null : this.map(document);
  }

  private toDocument(attachment: ConversationImageAttachment): Record<string, unknown> {
    return {
      _id: attachment.id,
      ownerId: attachment.ownerId,
      conversationId: attachment.conversationId,
      clientAttachmentId: attachment.clientAttachmentId,
      mediaType: attachment.mediaType,
      byteLength: attachment.byteLength,
      sha256: attachment.sha256,
      bytes: attachment.bytes,
      createdAt: attachment.createdAt,
    };
  }

  private map(document: ImageAttachmentDocument, fallback?: Buffer): ConversationImageAttachment {
    const bytes = document.bytes ?? fallback;
    if (bytes === undefined) throw new Error('Image attachment bytes were not selected');
    return {
      id: document._id,
      ownerId: document.ownerId,
      conversationId: document.conversationId,
      clientAttachmentId: document.clientAttachmentId,
      mediaType: document.mediaType,
      byteLength: document.byteLength,
      sha256: document.sha256,
      bytes: Buffer.from(bytes),
      createdAt: document.createdAt,
    };
  }

  private isDuplicateKeyError(error: unknown): boolean {
    return typeof error === 'object' && error !== null && 'code' in error && error.code === 11000;
  }
}
