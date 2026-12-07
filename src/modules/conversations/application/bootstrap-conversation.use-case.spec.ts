import type { AssistantResponse } from '../domain/assistant-response';
import type { Conversation } from '../domain/conversation';
import { BootstrapConversationUseCase } from './bootstrap-conversation.use-case';
import type { GetOrCreateCanonicalConversationUseCase } from './get-or-create-canonical-conversation.use-case';
import type { ActiveAssistantResponseReader } from './ports/assistant-response-repository';
import type { ConversationTimelineRepository } from './ports/conversation-timeline-repository';

describe('BootstrapConversationUseCase', () => {
  it('returns the newest owned timeline and active response for the canonical conversation', async () => {
    const conversation: Conversation = {
      id: '10000000-0000-4000-8000-000000000001',
      ownerId: 'owner-a',
      isCanonical: true,
      createdAt: new Date('2026-08-04T10:00:00.000Z'),
    };
    const activeResponse = {
      id: '20000000-0000-4000-8000-000000000001',
      ownerId: 'owner-a',
      conversationId: conversation.id,
      status: 'pending',
    } as AssistantResponse;
    const canonicalConversation = {
      execute: jest.fn().mockResolvedValue(conversation),
    } as unknown as GetOrCreateCanonicalConversationUseCase;
    const timeline = {
      listOwnedTimeline: jest.fn().mockResolvedValue({ items: [], nextPosition: null }),
    } as unknown as ConversationTimelineRepository;
    const responses = {
      findActiveOwnedByConversation: jest.fn().mockResolvedValue(activeResponse),
    } as ActiveAssistantResponseReader;

    const result = await new BootstrapConversationUseCase(
      canonicalConversation,
      timeline,
      responses,
    ).execute('owner-a');

    expect(canonicalConversation.execute).toHaveBeenCalledWith('owner-a');
    expect(timeline.listOwnedTimeline).toHaveBeenCalledWith(conversation.id, 'owner-a', null, 50);
    expect(responses.findActiveOwnedByConversation).toHaveBeenCalledWith(
      conversation.id,
      'owner-a',
    );
    expect(result).toEqual({
      conversation,
      timeline: { items: [], nextPosition: null },
      activeResponse,
    });
  });
});
