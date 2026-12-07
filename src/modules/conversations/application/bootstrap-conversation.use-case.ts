import type { AssistantResponse } from '../domain/assistant-response';
import type { Conversation } from '../domain/conversation';
import type { GetOrCreateCanonicalConversationUseCase } from './get-or-create-canonical-conversation.use-case';
import type {
  ConversationTimelineRepository,
  TimelinePage,
} from './ports/conversation-timeline-repository';
import type { ActiveAssistantResponseReader } from './ports/assistant-response-repository';

export interface BootstrapConversationOutput {
  conversation: Conversation;
  timeline: TimelinePage;
  activeResponse: AssistantResponse | null;
}

export class BootstrapConversationUseCase {
  constructor(
    private readonly canonicalConversation: GetOrCreateCanonicalConversationUseCase,
    private readonly timeline: ConversationTimelineRepository,
    private readonly responses: ActiveAssistantResponseReader,
  ) {}

  async execute(ownerId: string, timelineLimit = 50): Promise<BootstrapConversationOutput> {
    const conversation = await this.canonicalConversation.execute(ownerId);
    const [timeline, activeResponse] = await Promise.all([
      this.timeline.listOwnedTimeline(conversation.id, ownerId, null, timelineLimit),
      this.responses.findActiveOwnedByConversation(conversation.id, ownerId),
    ]);
    return { conversation, timeline, activeResponse };
  }
}
