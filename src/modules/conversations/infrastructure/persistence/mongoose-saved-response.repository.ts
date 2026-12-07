import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';

import type {
  SavedResponsePage,
  SavedResponsePosition,
  SavedResponseRepository,
} from '../../application/ports/saved-response-repository';
import type { SavedResponse } from '../../domain/saved-response';
import { SavedResponseDocument } from './saved-response.schema';

@Injectable()
export class MongooseSavedResponseRepository implements SavedResponseRepository {
  constructor(
    @InjectModel(SavedResponseDocument.name)
    private readonly savedResponses: Model<SavedResponseDocument>,
  ) {}

  async save(reference: SavedResponse): Promise<SavedResponse> {
    let document: SavedResponseDocument | null;
    try {
      document = await this.savedResponses
        .findOneAndUpdate(
          { ownerId: reference.ownerId, responseId: reference.responseId },
          { $setOnInsert: reference },
          { upsert: true, returnDocument: 'after' },
        )
        .exec();
    } catch (error: unknown) {
      if (!this.isDuplicateKeyError(error)) throw error;
      document = await this.savedResponses
        .findOne({ ownerId: reference.ownerId, responseId: reference.responseId })
        .exec();
    }
    if (document === null) throw new Error('Saved response upsert returned no document');
    return {
      ownerId: document.ownerId,
      conversationId: document.conversationId,
      responseId: document.responseId,
      savedAt: document.savedAt,
    };
  }

  private isDuplicateKeyError(error: unknown): boolean {
    return typeof error === 'object' && error !== null && 'code' in error && error.code === 11000;
  }

  async removeOwned(responseId: string, ownerId: string): Promise<void> {
    await this.savedResponses.deleteOne({ responseId, ownerId }).exec();
  }

  async isOwnedSaved(responseId: string, ownerId: string): Promise<boolean> {
    return (await this.savedResponses.exists({ responseId, ownerId })) !== null;
  }

  async listOwned(
    ownerId: string,
    after: SavedResponsePosition | null,
    limit: number,
  ): Promise<SavedResponsePage> {
    const position =
      after === null
        ? {}
        : {
            $or: [
              { savedAt: { $lt: after.savedAt } },
              { savedAt: after.savedAt, responseId: { $lt: after.responseId } },
            ],
          };
    const documents = await this.savedResponses
      .aggregate<{
        responseId: string;
        conversationId: string;
        content: string;
        createdAt: Date;
        savedAt: Date;
      }>([
        { $match: { ownerId, ...position } },
        { $sort: { savedAt: -1, responseId: -1 } },
        { $limit: limit + 1 },
        {
          $lookup: {
            from: 'assistant_responses',
            let: {
              responseId: '$responseId',
              savedOwnerId: '$ownerId',
              conversationId: '$conversationId',
            },
            pipeline: [
              {
                $match: {
                  $expr: {
                    $and: [
                      { $eq: ['$_id', '$$responseId'] },
                      { $eq: ['$ownerId', '$$savedOwnerId'] },
                      { $eq: ['$conversationId', '$$conversationId'] },
                      { $eq: ['$status', 'completed'] },
                    ],
                  },
                },
              },
              { $project: { _id: 0, content: 1, createdAt: 1 } },
            ],
            as: 'response',
          },
        },
        { $unwind: '$response' },
        { $match: { 'response.content': { $ne: '' } } },
        {
          $project: {
            _id: 0,
            responseId: 1,
            conversationId: 1,
            savedAt: 1,
            content: '$response.content',
            createdAt: '$response.createdAt',
          },
        },
      ])
      .exec();
    const hasMore = documents.length > limit;
    const items = documents.slice(0, limit);
    const last = items.at(-1);
    return {
      items,
      nextPosition:
        hasMore && last !== undefined
          ? { savedAt: last.savedAt, responseId: last.responseId }
          : null,
    };
  }
}
