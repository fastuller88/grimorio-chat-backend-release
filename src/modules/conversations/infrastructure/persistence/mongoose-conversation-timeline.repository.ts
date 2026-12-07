import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model, PipelineStage } from 'mongoose';

import type {
  ConversationTimelineRepository,
  TimelineDirection,
  TimelineItem,
  TimelinePage,
  TimelinePosition,
} from '../../application/ports/conversation-timeline-repository';
import { MessageDocument } from './message.schema';

@Injectable()
export class MongooseConversationTimelineRepository implements ConversationTimelineRepository {
  constructor(
    @InjectModel(MessageDocument.name) private readonly messages: Model<MessageDocument>,
  ) {}

  async listOwnedTimeline(
    conversationId: string,
    ownerId: string,
    after: TimelinePosition | null,
    limit: number,
  ): Promise<TimelinePage> {
    const page = await this.list(conversationId, ownerId, after, 'older', limit);
    return { ...page, items: page.items.reverse() };
  }

  async findOwnedResponseAnchor(
    conversationId: string,
    responseId: string,
    ownerId: string,
  ): Promise<TimelineItem | null> {
    const items = await this.aggregate(conversationId, ownerId, [
      { $match: { id: responseId, role: 'assistant' } },
      { $limit: 1 },
    ]);
    return items[0] ?? null;
  }

  async listOwnedTimelineRelativeTo(
    conversationId: string,
    ownerId: string,
    position: TimelinePosition,
    direction: TimelineDirection,
    limit: number,
  ): Promise<TimelinePage> {
    return this.list(conversationId, ownerId, position, direction, limit);
  }

  private async list(
    conversationId: string,
    ownerId: string,
    position: TimelinePosition | null,
    direction: TimelineDirection,
    limit: number,
  ): Promise<TimelinePage> {
    const comparison = direction === 'older' ? '$lt' : '$gt';
    const filter: PipelineStage.Match['$match'] =
      position === null
        ? {}
        : {
            $or: [
              { createdAt: { [comparison]: position.createdAt } },
              { createdAt: position.createdAt, id: { [comparison]: position.id } },
            ],
          };
    const sortDirection = direction === 'older' ? -1 : 1;
    const documents = await this.aggregate(conversationId, ownerId, [
      { $match: filter },
      { $sort: { createdAt: sortDirection, id: sortDirection } },
      { $limit: limit + 1 },
    ]);
    const hasMore = documents.length > limit;
    const selected = documents.slice(0, limit);
    const boundary = selected.at(-1);
    const items = direction === 'older' ? selected.reverse() : selected;
    return {
      items,
      nextPosition:
        hasMore && boundary !== undefined
          ? { createdAt: boundary.createdAt, id: boundary.id }
          : null,
    };
  }

  private aggregate(
    conversationId: string,
    ownerId: string,
    tail: PipelineStage[],
  ): Promise<TimelineItem[]> {
    return this.messages
      .aggregate<TimelineItem>([
        { $match: { ownerId, conversationId } },
        {
          $project: {
            _id: 0,
            id: '$_id',
            conversationId: 1,
            role: 'user',
            content: { $cond: [{ $eq: ['$content', ''] }, null, '$content'] },
            imageAttachment: { $ifNull: ['$imageAttachment', null] },
            status: 'completed',
            saved: { $literal: false },
            createdAt: 1,
          },
        },
        {
          $unionWith: {
            coll: 'assistant_responses',
            pipeline: [
              {
                $match: {
                  ownerId,
                  conversationId,
                  status: { $in: ['completed', 'failed', 'cancelled'] },
                },
              },
              {
                $project: {
                  _id: 0,
                  id: '$_id',
                  conversationId: 1,
                  role: 'assistant',
                  content: { $cond: [{ $eq: ['$status', 'completed'] }, '$content', null] },
                  imageAttachment: null,
                  status: 1,
                  saved: { $literal: false },
                  createdAt: 1,
                },
              },
            ],
          },
        },
        ...tail,
        {
          $lookup: {
            from: 'saved_responses',
            let: { itemId: '$id', itemOwnerId: ownerId, itemRole: '$role' },
            pipeline: [
              {
                $match: {
                  $expr: {
                    $and: [
                      { $eq: ['$responseId', '$$itemId'] },
                      { $eq: ['$ownerId', '$$itemOwnerId'] },
                      { $eq: ['$$itemRole', 'assistant'] },
                    ],
                  },
                },
              },
              { $limit: 1 },
            ],
            as: 'savedReference',
          },
        },
        { $set: { saved: { $gt: [{ $size: '$savedReference' }, 0] } } },
        { $unset: 'savedReference' },
      ])
      .exec();
  }
}
