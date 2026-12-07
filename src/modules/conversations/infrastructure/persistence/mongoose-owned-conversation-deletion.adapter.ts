import { Inject, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';

import {
  CONTINUITY_CHAPTER_STORE,
  type ContinuityChapterStorePort,
} from '../../application/continuity-chapter-store.port';
import type {
  DeleteOwnedConversationResult,
  OwnedConversationDeletionPort,
} from '../../application/ports/owned-conversation-deletion.port';
import { AssistantResponseDocument } from './assistant-response.schema';
import { ConversationDocument } from './conversation.schema';
import { MessageDocument } from './message.schema';
import { ImageAttachmentDocument } from './image-attachment.schema';
import { SavedResponseDocument } from './saved-response.schema';

@Injectable()
export class MongooseOwnedConversationDeletionAdapter implements OwnedConversationDeletionPort {
  constructor(
    @InjectModel(ConversationDocument.name)
    private readonly conversations: Model<ConversationDocument>,
    @InjectModel(MessageDocument.name)
    private readonly messages: Model<MessageDocument>,
    @InjectModel(AssistantResponseDocument.name)
    private readonly responses: Model<AssistantResponseDocument>,
    @InjectModel(ImageAttachmentDocument.name)
    private readonly imageAttachments: Model<ImageAttachmentDocument>,
    @InjectModel(SavedResponseDocument.name)
    private readonly savedResponses: Model<SavedResponseDocument>,
    @Inject(CONTINUITY_CHAPTER_STORE)
    private readonly continuityChapters: ContinuityChapterStorePort,
  ) {}

  async deleteOwnedConversation(
    conversationId: string,
    ownerId: string,
    deletedAt: Date,
  ): Promise<DeleteOwnedConversationResult> {
    const tombstone = await this.conversations
      .findOneAndUpdate(
        { _id: conversationId, ownerId },
        { $set: { deletedAt } },
        { returnDocument: 'after' },
      )
      .exec();
    if (tombstone === null) {
      return 'not_found';
    }
    await Promise.all([
      this.messages.deleteMany({ conversationId, ownerId }).exec(),
      this.responses.deleteMany({ conversationId, ownerId }).exec(),
      this.imageAttachments.deleteMany({ conversationId, ownerId }).exec(),
      this.savedResponses.deleteMany({ conversationId, ownerId }).exec(),
      this.continuityChapters.deleteOwnedConversation({ ownerId, conversationId }),
    ]);
    return 'deleted';
  }
}
