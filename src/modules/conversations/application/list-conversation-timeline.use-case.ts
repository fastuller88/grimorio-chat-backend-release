import { ConversationNotFoundError } from './conversation.errors';
import type { ConversationRepository } from './ports/conversation-repository';
import type {
  ConversationTimelineRepository,
  TimelinePage,
  TimelinePosition,
} from './ports/conversation-timeline-repository';
export class ListConversationTimelineUseCase {
  constructor(
    private readonly conversations: ConversationRepository,
    private readonly timeline: ConversationTimelineRepository,
  ) {}
  async execute(
    conversationId: string,
    ownerId: string,
    after: TimelinePosition | null,
    limit: number,
  ): Promise<TimelinePage> {
    if ((await this.conversations.findOwnedById(conversationId, ownerId)) === null)
      throw new ConversationNotFoundError();
    return this.timeline.listOwnedTimeline(conversationId, ownerId, after, limit);
  }
}
