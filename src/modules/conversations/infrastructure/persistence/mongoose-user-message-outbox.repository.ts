import { Injectable } from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import type { Connection, Model } from 'mongoose';

import type { UserMessageOutboxRepository } from '../../application/ports/user-message-outbox-repository';
import type { AppendUserMessageResult } from '../../application/ports/conversation-repository';
import type { UserMessage } from '../../domain/user-message';
import type {
  ClaimedUserMessageOutboxEvent,
  UserMessageOutboxEvent,
} from '../../domain/user-message-outbox-event';
import { ConversationDocument } from './conversation.schema';
import { MessageDocument } from './message.schema';
import { UserMessageOutboxDocument } from './user-message-outbox.schema';

@Injectable()
export class MongooseUserMessageOutboxRepository implements UserMessageOutboxRepository {
  constructor(
    @InjectConnection() private readonly connection: Connection,
    @InjectModel(ConversationDocument.name)
    private readonly conversations: Model<ConversationDocument>,
    @InjectModel(MessageDocument.name) private readonly messages: Model<MessageDocument>,
    @InjectModel(UserMessageOutboxDocument.name)
    private readonly events: Model<UserMessageOutboxDocument>,
  ) {}

  async enqueueWithUserMessage(
    message: UserMessage,
    event: UserMessageOutboxEvent,
  ): Promise<AppendUserMessageResult> {
    const existing = await this.findEquivalent(message);
    if (existing !== null) return existing;
    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        await this.messages.create([this.toMessageDocument(message)], { session });
        await this.events.create([this.toEventDocument(event)], { session });
        await this.conversations
          .updateOne(
            { _id: message.conversationId, ownerId: message.ownerId, deletedAt: null },
            { $max: { updatedAt: message.createdAt } },
            { session },
          )
          .exec();
      });
      return { outcome: 'created', message };
    } catch (error: unknown) {
      if (!isDuplicateKeyError(error)) throw error;
      return (await this.findEquivalent(message)) ?? { outcome: 'conflict' };
    } finally {
      await session.endSession();
    }
  }

  async claimNext(input: {
    now: Date;
    leaseOwner: string;
    leaseExpiresAt: Date;
  }): Promise<ClaimedUserMessageOutboxEvent | null> {
    const document = await this.events
      .findOneAndUpdate(
        {
          $or: [
            { status: 'pending', availableAt: { $lte: input.now } },
            { status: 'processing', leaseExpiresAt: { $lte: input.now } },
          ],
        },
        {
          $set: {
            status: 'processing',
            leaseOwner: input.leaseOwner,
            leaseExpiresAt: input.leaseExpiresAt,
            updatedAt: input.now,
          },
          $unset: { errorCode: '' },
          $inc: { attemptCount: 1, revision: 1 },
        },
        { sort: { availableAt: 1, createdAt: 1, _id: 1 }, returnDocument: 'after' },
      )
      .exec();
    return document === null ? null : (this.map(document) as ClaimedUserMessageOutboxEvent);
  }

  async markCompleted(input: {
    eventId: string;
    leaseOwner: string;
    revision: number;
    completedAt: Date;
    purgeAt?: Date;
  }): Promise<boolean> {
    const result = await this.events
      .updateOne(processingLease(input), {
        $set: {
          status: 'completed',
          completedAt: input.completedAt,
          updatedAt: input.completedAt,
          ...(input.purgeAt === undefined ? {} : { purgeAt: input.purgeAt }),
        },
        $unset: { leaseOwner: '', leaseExpiresAt: '', errorCode: '' },
        $inc: { revision: 1 },
      })
      .exec();
    return result.modifiedCount === 1;
  }

  async reschedule(input: {
    eventId: string;
    leaseOwner: string;
    revision: number;
    availableAt: Date;
    errorCode: string;
    updatedAt: Date;
  }): Promise<boolean> {
    const result = await this.events
      .updateOne(processingLease(input), {
        $set: {
          status: 'pending',
          availableAt: input.availableAt,
          errorCode: input.errorCode,
          updatedAt: input.updatedAt,
        },
        $unset: { leaseOwner: '', leaseExpiresAt: '' },
        $inc: { revision: 1 },
      })
      .exec();
    return result.modifiedCount === 1;
  }

  async markDeadLetter(input: {
    eventId: string;
    leaseOwner: string;
    revision: number;
    errorCode: string;
    updatedAt: Date;
    purgeAt?: Date;
  }): Promise<boolean> {
    const result = await this.events
      .updateOne(processingLease(input), {
        $set: {
          status: 'dead_letter',
          errorCode: input.errorCode,
          updatedAt: input.updatedAt,
          ...(input.purgeAt === undefined ? {} : { purgeAt: input.purgeAt }),
        },
        $unset: { leaseOwner: '', leaseExpiresAt: '' },
        $inc: { revision: 1 },
      })
      .exec();
    return result.modifiedCount === 1;
  }

  async deleteOwned(ownerId: string, conversationId?: string): Promise<number> {
    const result = await this.events
      .deleteMany({ ownerId, ...(conversationId === undefined ? {} : { conversationId }) })
      .exec();
    return result.deletedCount;
  }

  private async findEquivalent(message: UserMessage): Promise<AppendUserMessageResult | null> {
    const existing = await this.messages
      .findOne({ ownerId: message.ownerId, clientMessageId: message.clientMessageId })
      .exec();
    if (existing === null) return null;
    if (
      existing.conversationId !== message.conversationId ||
      existing.content !== message.content ||
      existing.role !== message.role ||
      (existing.imageAttachment?.id ?? null) !== (message.imageAttachment?.id ?? null)
    )
      return { outcome: 'conflict' };
    return {
      outcome: 'existing',
      message: {
        id: existing._id,
        ownerId: existing.ownerId,
        conversationId: existing.conversationId,
        clientMessageId: existing.clientMessageId,
        role: existing.role,
        content: existing.content,
        ...(existing.imageAttachment === undefined
          ? {}
          : {
              imageAttachment: {
                id: existing.imageAttachment.id,
                mediaType: existing.imageAttachment.mediaType,
                byteLength: existing.imageAttachment.byteLength,
              },
            }),
        createdAt: existing.createdAt,
      },
    };
  }

  private toMessageDocument(message: UserMessage): Record<string, unknown> {
    return {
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
    };
  }

  private toEventDocument(event: UserMessageOutboxEvent): Record<string, unknown> {
    return { ...event, _id: event.id, id: undefined };
  }

  private map(document: UserMessageOutboxDocument): UserMessageOutboxEvent {
    return {
      id: document._id,
      eventType: document.eventType,
      schemaVersion: document.schemaVersion,
      messageId: document.messageId,
      conversationId: document.conversationId,
      ownerId: document.ownerId,
      status: document.status,
      attemptCount: document.attemptCount,
      availableAt: document.availableAt,
      createdAt: document.createdAt,
      updatedAt: document.updatedAt,
      revision: document.revision,
      ...(document.leaseOwner === undefined ? {} : { leaseOwner: document.leaseOwner }),
      ...(document.leaseExpiresAt === undefined ? {} : { leaseExpiresAt: document.leaseExpiresAt }),
      ...(document.errorCode === undefined ? {} : { errorCode: document.errorCode }),
      ...(document.completedAt === undefined ? {} : { completedAt: document.completedAt }),
      ...(document.purgeAt === undefined ? {} : { purgeAt: document.purgeAt }),
    };
  }
}

function processingLease(input: {
  eventId: string;
  leaseOwner: string;
  revision: number;
}): Record<string, unknown> {
  return {
    _id: input.eventId,
    status: 'processing',
    leaseOwner: input.leaseOwner,
    revision: input.revision,
  };
}

function isDuplicateKeyError(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === 11000;
}
