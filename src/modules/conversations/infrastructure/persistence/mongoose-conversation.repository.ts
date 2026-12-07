import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';

import type {
  AppendUserMessageResult,
  ConversationRepository,
  ConversationPage,
  ConversationPosition,
  MessagePage,
  MessagePosition,
} from '../../application/ports/conversation-repository';
import type { Conversation } from '../../domain/conversation';
import type { UserMessage } from '../../domain/user-message';
import { ConversationDocument } from './conversation.schema';
import { MessageDocument } from './message.schema';
import { WebReadinessIndexGuard } from '../system/web-readiness-index.guard';

@Injectable()
export class MongooseConversationRepository implements ConversationRepository {
  constructor(
    @InjectModel(ConversationDocument.name)
    private readonly conversations: Model<ConversationDocument>,
    @InjectModel(MessageDocument.name)
    private readonly messages: Model<MessageDocument>,
    private readonly webReadinessIndexes: WebReadinessIndexGuard,
  ) {}

  async create(conversation: Conversation): Promise<void> {
    await this.conversations.create({
      _id: conversation.id,
      ownerId: conversation.ownerId,
      ...(conversation.grimorioId === undefined ? {} : { grimorioId: conversation.grimorioId }),
      isCanonical: conversation.isCanonical ?? false,
      createdAt: conversation.createdAt,
      updatedAt: conversation.updatedAt ?? conversation.createdAt,
      deletedAt: null,
    });
  }

  async findOrCreateCanonical(conversation: Conversation): Promise<Conversation> {
    await this.webReadinessIndexes.ensureReady();
    try {
      const document = await this.conversations
        .findOneAndUpdate(
          { ownerId: conversation.ownerId, isCanonical: true, deletedAt: null },
          {
            $setOnInsert: {
              _id: conversation.id,
              ownerId: conversation.ownerId,
              ...(conversation.grimorioId === undefined
                ? {}
                : { grimorioId: conversation.grimorioId }),
              isCanonical: true,
              createdAt: conversation.createdAt,
              updatedAt: conversation.updatedAt ?? conversation.createdAt,
              deletedAt: null,
            },
          },
          { upsert: true, returnDocument: 'after' },
        )
        .exec();
      if (document === null) {
        throw new Error('Canonical conversation upsert returned no document');
      }
      return this.mapConversation(document);
    } catch (error: unknown) {
      if (!this.isDuplicateKeyError(error)) {
        throw error;
      }
      const existing = await this.conversations
        .findOne({ ownerId: conversation.ownerId, isCanonical: true, deletedAt: null })
        .exec();
      if (existing === null) {
        throw error;
      }
      return this.mapConversation(existing);
    }
  }

  async listOwnedConversations(ownerId: string, limit: number): Promise<Conversation[]> {
    return (await this.listOwnedConversationPage(ownerId, null, limit)).items;
  }

  async listOwnedConversationPage(
    ownerId: string,
    after: ConversationPosition | null,
    limit: number,
  ): Promise<ConversationPage> {
    const documents = await this.conversations
      .find({
        ownerId,
        deletedAt: null,
        ...(after === null
          ? {}
          : {
              $or: [
                { updatedAt: { $lt: after.updatedAt } },
                { updatedAt: after.updatedAt, _id: { $lt: after.id } },
              ],
            }),
      })
      .sort({ updatedAt: -1, _id: -1 })
      .limit(limit + 1)
      .exec();
    const hasMore = documents.length > limit;
    const items = documents.slice(0, limit).map((document) => this.mapConversation(document));
    const last = items.at(-1);
    return {
      items,
      nextPosition:
        hasMore && last !== undefined
          ? { updatedAt: last.updatedAt ?? last.createdAt, id: last.id }
          : null,
    };
  }

  async findOwnedById(conversationId: string, ownerId: string): Promise<Conversation | null> {
    const document = await this.conversations
      .findOne({ _id: conversationId, ownerId, deletedAt: null })
      .exec();
    return document === null ? null : this.mapConversation(document);
  }

  async assignOwnedGrimorioIfMissing(
    conversationId: string,
    ownerId: string,
    grimorioId: string,
  ): Promise<Conversation | null> {
    await this.conversations
      .updateOne(
        {
          _id: conversationId,
          ownerId,
          deletedAt: null,
          $or: [{ grimorioId: { $exists: false } }, { grimorioId: null }],
        },
        { $set: { grimorioId } },
      )
      .exec();
    return this.findOwnedById(conversationId, ownerId);
  }

  async appendUserMessage(message: UserMessage): Promise<AppendUserMessageResult> {
    try {
      const document = await this.messages.create({
        _id: message.id,
        ownerId: message.ownerId,
        conversationId: message.conversationId,
        clientMessageId: message.clientMessageId,
        role: message.role,
        content: message.content,
        ...(message.imageAttachment === undefined
          ? {}
          : { imageAttachment: message.imageAttachment }),
        createdAt: message.createdAt,
      });
      return { outcome: 'created', message: this.mapMessage(document) };
    } catch (error: unknown) {
      if (!this.isDuplicateKeyError(error)) {
        throw error;
      }
      const existing = await this.messages
        .findOne({ ownerId: message.ownerId, clientMessageId: message.clientMessageId })
        .exec();
      if (
        existing === null ||
        existing.conversationId !== message.conversationId ||
        existing.content !== message.content ||
        existing.role !== message.role ||
        (existing.imageAttachment?.id ?? null) !== (message.imageAttachment?.id ?? null)
      ) {
        return { outcome: 'conflict' };
      }
      return { outcome: 'existing', message: this.mapMessage(existing) };
    }
  }

  async touchOwnedConversation(
    conversationId: string,
    ownerId: string,
    updatedAt: Date,
  ): Promise<void> {
    await this.conversations
      .updateOne({ _id: conversationId, ownerId, deletedAt: null }, { $max: { updatedAt } })
      .exec();
  }

  async listOwnedMessages(
    conversationId: string,
    ownerId: string,
    after: MessagePosition | null,
    limit: number,
  ): Promise<MessagePage> {
    const filter = {
      conversationId,
      ownerId,
      ...(after === null
        ? {}
        : {
            $or: [
              { createdAt: { $gt: after.createdAt } },
              { createdAt: after.createdAt, _id: { $gt: after.id } },
            ],
          }),
    };
    const documents = await this.messages
      .find(filter)
      .sort({ createdAt: 1, _id: 1 })
      .limit(limit + 1)
      .exec();
    const hasMore = documents.length > limit;
    const items = documents.slice(0, limit).map((document) => this.mapMessage(document));
    const last = items.at(-1);
    return {
      items,
      nextPosition:
        hasMore && last !== undefined ? { createdAt: last.createdAt, id: last.id } : null,
    };
  }

  async listRecentOwnedMessages(
    conversationId: string,
    ownerId: string,
    limit: number,
    asOf?: Date,
  ): Promise<UserMessage[]> {
    const documents = await this.messages
      .find({
        conversationId,
        ownerId,
        ...(asOf === undefined ? {} : { createdAt: { $lte: asOf } }),
      })
      .sort({ createdAt: -1, _id: -1 })
      .limit(limit)
      .exec();
    return documents.reverse().map((document) => this.mapMessage(document));
  }

  async findLatestOwnedUserMessage(
    conversationId: string,
    ownerId: string,
  ): Promise<UserMessage | null> {
    const document = await this.messages
      .findOne({ conversationId, ownerId, role: 'user' })
      .sort({ createdAt: -1, _id: -1 })
      .exec();
    return document === null ? null : this.mapMessage(document);
  }

  async findOwnedUserMessageById(
    messageId: string,
    conversationId: string,
    ownerId: string,
  ): Promise<UserMessage | null> {
    const document = await this.messages
      .findOne({ _id: messageId, conversationId, ownerId, role: 'user' })
      .exec();
    return document === null ? null : this.mapMessage(document);
  }

  private mapMessage(document: MessageDocument): UserMessage {
    return {
      id: document._id,
      ownerId: document.ownerId,
      conversationId: document.conversationId,
      clientMessageId: document.clientMessageId,
      role: document.role,
      content: document.content,
      ...(document.imageAttachment === undefined
        ? {}
        : {
            imageAttachment: {
              id: document.imageAttachment.id,
              mediaType: document.imageAttachment.mediaType,
              byteLength: document.imageAttachment.byteLength,
            },
          }),
      createdAt: document.createdAt,
    };
  }

  private mapConversation(document: ConversationDocument): Conversation {
    return {
      id: document._id,
      ownerId: document.ownerId,
      ...(document.grimorioId === undefined ? {} : { grimorioId: document.grimorioId }),
      ...(document.isCanonical ? { isCanonical: true } : {}),
      createdAt: document.createdAt,
      updatedAt: document.updatedAt ?? document.createdAt,
    };
  }

  private isDuplicateKeyError(error: unknown): boolean {
    return typeof error === 'object' && error !== null && 'code' in error && error.code === 11000;
  }
}
