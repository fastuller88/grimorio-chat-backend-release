export const CONVERSATION_TIMELINE_REPOSITORY = Symbol('CONVERSATION_TIMELINE_REPOSITORY');

export interface TimelinePosition {
  createdAt: Date;
  id: string;
}
export interface TimelineItem {
  id: string;
  conversationId: string;
  role: 'user' | 'assistant';
  content: string | null;
  imageAttachment: { id: string; mediaType: string; byteLength: number } | null;
  status: 'completed' | 'failed' | 'cancelled';
  saved: boolean;
  createdAt: Date;
}
export interface TimelinePage {
  items: TimelineItem[];
  nextPosition: TimelinePosition | null;
}
export type TimelineDirection = 'older' | 'newer';
export interface TimelineContextPage {
  items: TimelineItem[];
  olderPosition: TimelinePosition | null;
  newerPosition: TimelinePosition | null;
}
export interface ConversationTimelineRepository {
  listOwnedTimeline(
    conversationId: string,
    ownerId: string,
    after: TimelinePosition | null,
    limit: number,
  ): Promise<TimelinePage>;
  findOwnedResponseAnchor(
    conversationId: string,
    responseId: string,
    ownerId: string,
  ): Promise<TimelineItem | null>;
  listOwnedTimelineRelativeTo(
    conversationId: string,
    ownerId: string,
    position: TimelinePosition,
    direction: TimelineDirection,
    limit: number,
  ): Promise<TimelinePage>;
}
