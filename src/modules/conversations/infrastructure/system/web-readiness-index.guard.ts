import { Injectable, type OnApplicationBootstrap } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';

import type { Environment } from '../../../../config/environment';
import {
  ACTIVE_RESPONSE_INDEX_NAME,
  AssistantResponseDocument,
} from '../persistence/assistant-response.schema';
import {
  CANONICAL_CONVERSATION_INDEX_NAME,
  ConversationDocument,
} from '../persistence/conversation.schema';
import {
  IMAGE_ATTACHMENT_CONVERSATION_INDEX_NAME,
  IMAGE_ATTACHMENT_IDEMPOTENCY_INDEX_NAME,
  ImageAttachmentDocument,
} from '../persistence/image-attachment.schema';
import {
  SAVED_RESPONSE_PAGINATION_INDEX_NAME,
  SAVED_RESPONSE_UNIQUENESS_INDEX_NAME,
  SavedResponseDocument,
} from '../persistence/saved-response.schema';

@Injectable()
export class WebReadinessIndexGuard implements OnApplicationBootstrap {
  private readiness: Promise<void> | undefined;

  constructor(
    private readonly config: ConfigService<Environment, true>,
    @InjectModel(ConversationDocument.name)
    private readonly conversations: Model<ConversationDocument>,
    @InjectModel(AssistantResponseDocument.name)
    private readonly responses: Model<AssistantResponseDocument>,
    @InjectModel(ImageAttachmentDocument.name)
    private readonly attachments: Model<ImageAttachmentDocument>,
    @InjectModel(SavedResponseDocument.name)
    private readonly savedResponses: Model<SavedResponseDocument>,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    if (this.config.get('NODE_ENV', { infer: true }) === 'production') {
      await this.ensureReady();
    }
  }

  async ensureReady(): Promise<void> {
    this.readiness ??= this.verify().catch((error: unknown) => {
      this.readiness = undefined;
      throw error;
    });
    return this.readiness;
  }

  private async verify(): Promise<void> {
    if (this.config.get('NODE_ENV', { infer: true }) !== 'production') {
      await Promise.all([
        this.conversations.init(),
        this.responses.init(),
        this.attachments.init(),
        this.savedResponses.init(),
      ]);
    }

    const [
      conversationIndexes,
      responseIndexes,
      attachmentIndexes,
      savedResponseIndexes,
      missingActiveLeases,
      staleTerminalLeases,
    ] = await Promise.all([
      indexNames(this.conversations),
      indexNames(this.responses),
      indexNames(this.attachments),
      indexNames(this.savedResponses),
      this.responses.countDocuments({
        status: { $in: ['pending', 'in_progress'] },
        holdsActiveLease: { $ne: true },
      }),
      this.responses.countDocuments({
        status: { $in: ['completed', 'failed', 'cancelled'] },
        holdsActiveLease: true,
      }),
    ]);
    const conversationIndexPresent = conversationIndexes.includes(
      CANONICAL_CONVERSATION_INDEX_NAME,
    );
    const activeResponseIndexPresent = responseIndexes.includes(ACTIVE_RESPONSE_INDEX_NAME);
    if (
      !conversationIndexPresent ||
      !activeResponseIndexPresent ||
      !attachmentIndexes.includes(IMAGE_ATTACHMENT_IDEMPOTENCY_INDEX_NAME) ||
      !attachmentIndexes.includes(IMAGE_ATTACHMENT_CONVERSATION_INDEX_NAME) ||
      !savedResponseIndexes.includes(SAVED_RESPONSE_UNIQUENESS_INDEX_NAME) ||
      !savedResponseIndexes.includes(SAVED_RESPONSE_PAGINATION_INDEX_NAME) ||
      missingActiveLeases > 0 ||
      staleTerminalLeases > 0
    ) {
      throw new Error('Web readiness indexes are not provisioned');
    }
  }
}

async function indexNames<T>(model: Model<T>): Promise<string[]> {
  try {
    return (await model.collection.indexes()).flatMap(({ name }) =>
      name === undefined ? [] : [name],
    );
  } catch (error: unknown) {
    if (isNamespaceNotFound(error)) return [];
    throw error;
  }
}

function isNamespaceNotFound(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === 26;
}
