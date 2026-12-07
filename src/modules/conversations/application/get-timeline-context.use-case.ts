import { AssistantResponseNotFoundError } from './conversation.errors';
import type {
  ConversationTimelineRepository,
  TimelineContextPage,
  TimelineDirection,
  TimelinePosition,
} from './ports/conversation-timeline-repository';

export interface TimelineContextCursor {
  anchorId: string;
  direction: TimelineDirection;
  position: TimelinePosition;
}

export class GetTimelineContextUseCase {
  constructor(private readonly timeline: ConversationTimelineRepository) {}

  async execute(
    conversationId: string,
    responseId: string,
    ownerId: string,
    limit: number,
    cursor: TimelineContextCursor | null,
  ): Promise<TimelineContextPage> {
    const anchor = await this.timeline.findOwnedResponseAnchor(conversationId, responseId, ownerId);
    if (anchor === null) throw new AssistantResponseNotFoundError();

    if (cursor !== null) {
      if (cursor.anchorId !== responseId) throw new InvalidTimelineContextCursorError();
      const page = await this.timeline.listOwnedTimelineRelativeTo(
        conversationId,
        ownerId,
        cursor.position,
        cursor.direction,
        limit,
      );
      return {
        items: page.items,
        olderPosition: cursor.direction === 'older' ? page.nextPosition : null,
        newerPosition: cursor.direction === 'newer' ? page.nextPosition : null,
      };
    }

    const sideLimit = limit;
    const [older, newer] = await Promise.all([
      this.timeline.listOwnedTimelineRelativeTo(
        conversationId,
        ownerId,
        this.positionOf(anchor),
        'older',
        sideLimit,
      ),
      this.timeline.listOwnedTimelineRelativeTo(
        conversationId,
        ownerId,
        this.positionOf(anchor),
        'newer',
        sideLimit,
      ),
    ]);
    const olderTarget = Math.floor((limit - 1) / 2);
    const newerTarget = limit - 1 - olderTarget;
    let olderCount = Math.min(older.items.length, olderTarget);
    let newerCount = Math.min(newer.items.length, newerTarget);
    let remaining = limit - 1 - olderCount - newerCount;
    const extraOlder = Math.min(remaining, older.items.length - olderCount);
    olderCount += extraOlder;
    remaining -= extraOlder;
    newerCount += Math.min(remaining, newer.items.length - newerCount);

    const selectedOlder = older.items.slice(older.items.length - olderCount);
    const selectedNewer = newer.items.slice(0, newerCount);
    return {
      items: [...selectedOlder, anchor, ...selectedNewer],
      olderPosition:
        older.items.length > olderCount || older.nextPosition !== null
          ? this.positionOf(selectedOlder[0] ?? anchor)
          : null,
      newerPosition:
        newer.items.length > newerCount || newer.nextPosition !== null
          ? this.positionOf(selectedNewer.at(-1) ?? anchor)
          : null,
    };
  }

  private positionOf(item: TimelineContextPage['items'][number]): TimelinePosition {
    return { createdAt: item.createdAt, id: item.id };
  }
}

export class InvalidTimelineContextCursorError extends Error {}
