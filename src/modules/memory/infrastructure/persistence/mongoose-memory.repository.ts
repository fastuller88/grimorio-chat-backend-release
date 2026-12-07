import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';

import type {
  CorrectMemoryResult,
  CreateMemoryResult,
  DeleteMemoryResult,
  MemoryPage,
  MemoryPosition,
  MemoryRepository,
} from '../../application/ports/memory-repository';
import type { Memory } from '../../domain/memory';
import { MemoryDocument, type MemoryHydratedDocument } from './memory.schema';

@Injectable()
export class MongooseMemoryRepository implements MemoryRepository {
  constructor(
    @InjectModel(MemoryDocument.name)
    private readonly memories: Model<MemoryDocument>,
  ) {}

  async create(memory: Memory): Promise<CreateMemoryResult> {
    try {
      const document = await this.memories.create({
        _id: memory.id,
        ownerId: memory.ownerId,
        clientMemoryId: memory.clientMemoryId,
        content: memory.content,
        origin: memory.origin,
        status: memory.status,
        sourceConversationId: memory.provenance.conversationId,
        sourceMessageId: memory.provenance.messageId,
        kind: memory.kind,
        confidence: memory.confidence,
        sources: memory.sources,
        revision: memory.version,
        createdAt: memory.createdAt,
        updatedAt: memory.updatedAt,
        deletedAt: null,
      });
      return { outcome: 'created', memory: this.mapActive(document) };
    } catch (error: unknown) {
      if (!this.isDuplicateKeyError(error)) {
        throw error;
      }
      const existing = await this.memories
        .findOne({ ownerId: memory.ownerId, clientMemoryId: memory.clientMemoryId })
        .exec();
      if (
        existing === null ||
        existing.deletedAt !== null ||
        !this.hasEquivalentInput(existing, memory)
      ) {
        return { outcome: 'conflict' };
      }
      return { outcome: 'existing', memory: this.mapActive(existing) };
    }
  }

  async findOwnedActiveById(memoryId: string, ownerId: string): Promise<Memory | null> {
    const document = await this.memories
      .findOne({ _id: memoryId, ownerId, deletedAt: null })
      .exec();
    return document === null ? null : this.mapActive(document);
  }

  async listOwnedActive(
    ownerId: string,
    after: MemoryPosition | null,
    limit: number,
  ): Promise<MemoryPage> {
    const filter = {
      ownerId,
      deletedAt: null,
      ...(after === null
        ? {}
        : {
            $or: [
              { createdAt: { $gt: after.createdAt } },
              { createdAt: after.createdAt, _id: { $gt: after.id } },
            ],
          }),
    };
    const documents = await this.memories
      .find(filter)
      .sort({ createdAt: 1, _id: 1 })
      .limit(limit + 1)
      .exec();
    const hasMore = documents.length > limit;
    const items = documents.slice(0, limit).map((document) => this.mapActive(document));
    const last = items.at(-1);
    return {
      items,
      nextPosition:
        hasMore && last !== undefined ? { createdAt: last.createdAt, id: last.id } : null,
    };
  }

  async exportOwnedActive(ownerId: string, limit: number): Promise<Memory[]> {
    const documents = await this.memories
      .find({ ownerId, deletedAt: null })
      .sort({ createdAt: 1, _id: 1 })
      .limit(limit)
      .exec();
    return documents.map((document) => this.mapActive(document));
  }

  async listOwnedContext(input: {
    ownerId: string;
    asOf: Date;
    currentSourceMessageId: string;
    limit: number;
  }): Promise<Memory[]> {
    const documents = await this.memories
      .find({
        ownerId: input.ownerId,
        status: { $in: ['proposed', 'confirmed'] },
        deletedAt: null,
        createdAt: { $lte: input.asOf },
        updatedAt: { $lte: input.asOf },
        sourceMessageId: { $ne: input.currentSourceMessageId },
        'sources.messageId': { $ne: input.currentSourceMessageId },
      })
      .sort({ updatedAt: -1, _id: 1 })
      .limit(input.limit)
      .exec();
    return documents.map((document) => this.mapActive(document));
  }

  async confirmOwned(memoryId: string, ownerId: string, updatedAt: Date): Promise<Memory | null> {
    const updated = await this.memories
      .findOneAndUpdate(
        { _id: memoryId, ownerId, deletedAt: null, status: 'proposed' },
        { $set: { status: 'confirmed', updatedAt }, $inc: { revision: 1 } },
        { returnDocument: 'after' },
      )
      .exec();
    if (updated !== null) {
      return this.mapActive(updated);
    }
    return this.findOwnedActiveById(memoryId, ownerId);
  }

  async correctOwned(
    memoryId: string,
    ownerId: string,
    expectedVersion: number,
    content: string,
    updatedAt: Date,
  ): Promise<CorrectMemoryResult> {
    const updated = await this.memories
      .findOneAndUpdate(
        { _id: memoryId, ownerId, deletedAt: null, revision: expectedVersion },
        { $set: { content, updatedAt }, $inc: { revision: 1 } },
        { returnDocument: 'after' },
      )
      .exec();
    if (updated !== null) {
      return { outcome: 'updated', memory: this.mapActive(updated) };
    }
    const current = await this.findOwnedActiveById(memoryId, ownerId);
    if (current === null) {
      return { outcome: 'not_found' };
    }
    if (current.version === expectedVersion + 1 && current.content === content) {
      return { outcome: 'existing', memory: current };
    }
    return { outcome: 'conflict' };
  }

  async deleteOwned(
    memoryId: string,
    ownerId: string,
    deletedAt: Date,
  ): Promise<DeleteMemoryResult> {
    const result = await this.memories
      .updateOne(
        { _id: memoryId, ownerId, deletedAt: null },
        {
          $set: { deletedAt, updatedAt: deletedAt },
          $inc: { revision: 1 },
          $unset: {
            content: 1,
            origin: 1,
            status: 1,
            sourceConversationId: 1,
            sourceMessageId: 1,
            kind: 1,
            confidence: 1,
            sources: 1,
          },
        },
      )
      .exec();
    if (result.modifiedCount === 1) {
      return 'deleted';
    }
    const tombstone = await this.memories
      .findOne({ _id: memoryId, ownerId })
      .select('deletedAt')
      .exec();
    return tombstone?.deletedAt instanceof Date ? 'existing' : 'not_found';
  }

  private hasEquivalentInput(document: MemoryDocument, memory: Memory): boolean {
    const existing = this.mapActive(document);
    return (
      existing.content === memory.content &&
      existing.origin === memory.origin &&
      existing.provenance.conversationId === memory.provenance.conversationId &&
      existing.provenance.messageId === memory.provenance.messageId &&
      existing.kind === memory.kind &&
      existing.confidence === memory.confidence &&
      JSON.stringify(existing.sources) === JSON.stringify(memory.sources)
    );
  }

  private mapActive(document: MemoryDocument | MemoryHydratedDocument): Memory {
    if (
      document.deletedAt !== null ||
      document.content === undefined ||
      document.origin === undefined ||
      document.status === undefined ||
      document.sourceConversationId === undefined ||
      document.sourceMessageId === undefined
    ) {
      throw new Error('Cannot map deleted or malformed memory');
    }
    const sources =
      document.sources === undefined || document.sources.length === 0
        ? [
            {
              conversationId: document.sourceConversationId,
              messageId: document.sourceMessageId,
              role: 'origin' as const,
            },
          ]
        : document.sources.map((source) => ({
            conversationId: source.conversationId,
            messageId: source.messageId,
            role: source.role,
          }));
    return {
      id: document._id,
      ownerId: document.ownerId,
      clientMemoryId: document.clientMemoryId,
      content: document.content,
      origin: document.origin,
      status: document.status,
      provenance: {
        conversationId: document.sourceConversationId,
        messageId: document.sourceMessageId,
      },
      kind: document.kind ?? 'general',
      confidence: document.confidence ?? (document.origin === 'user_statement' ? 1 : 0.5),
      sources,
      version: document.revision,
      createdAt: document.createdAt,
      updatedAt: document.updatedAt,
    };
  }

  private isDuplicateKeyError(error: unknown): boolean {
    return typeof error === 'object' && error !== null && 'code' in error && error.code === 11000;
  }
}
