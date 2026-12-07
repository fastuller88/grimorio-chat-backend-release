import { getModelToken } from '@nestjs/mongoose';
import type { Model, Types } from 'mongoose';

import {
  CONVERSATION_TIMELINE_REPOSITORY,
  type ConversationTimelineRepository,
} from '../../src/modules/conversations/application/ports/conversation-timeline-repository';
import { AssistantResponseDocument } from '../../src/modules/conversations/infrastructure/persistence/assistant-response.schema';
import { MessageDocument } from '../../src/modules/conversations/infrastructure/persistence/message.schema';
import {
  closeTestApplication,
  createTestApplication,
  type TestApplication,
} from '../support/create-test-application';

describe('MongooseConversationTimelineRepository context navigation', () => {
  let testApplication: TestApplication;
  let timeline: ConversationTimelineRepository;
  let messages: Model<MessageDocument>;
  let responses: Model<AssistantResponseDocument>;

  beforeAll(async () => {
    testApplication = await createTestApplication();
    timeline = testApplication.app.get(CONVERSATION_TIMELINE_REPOSITORY);
    messages = testApplication.app.get(getModelToken(MessageDocument.name));
    responses = testApplication.app.get(getModelToken(AssistantResponseDocument.name));
  });

  afterAll(async () => closeTestApplication(testApplication));

  it('uses owner-scoped compound boundaries without duplicates when timestamps tie', async () => {
    const ownerId = 'timeline-context-owner';
    const conversationId = '70000000-0000-4000-8000-000000000001';
    const instant = new Date('2026-08-14T12:00:00.000Z');
    await messages.db.collection('messages').insertMany(
      ['70000000-0000-4000-8000-000000000010', '70000000-0000-4000-8000-000000000020'].map(
        (_id, index) => ({
          _id: _id as unknown as Types.ObjectId,
          ownerId,
          conversationId,
          clientMessageId: `context-message-${index}`,
          role: 'user',
          content: `message ${index}`,
          createdAt: instant,
        }),
      ),
    );
    const anchorId = '70000000-0000-4000-8000-000000000015';
    await responses.db.collection('assistant_responses').insertOne({
      _id: anchorId as unknown as Types.ObjectId,
      ownerId,
      conversationId,
      status: 'completed',
      content: 'anchor content',
      createdAt: instant,
    });

    const anchor = await timeline.findOwnedResponseAnchor(conversationId, anchorId, ownerId);
    expect(anchor).toMatchObject({ id: anchorId, content: 'anchor content' });
    await expect(
      timeline.findOwnedResponseAnchor(conversationId, anchorId, 'foreign-without-anchor'),
    ).resolves.toBeNull();

    const older = await timeline.listOwnedTimelineRelativeTo(
      conversationId,
      ownerId,
      { createdAt: instant, id: anchorId },
      'older',
      1,
    );
    const newer = await timeline.listOwnedTimelineRelativeTo(
      conversationId,
      ownerId,
      { createdAt: instant, id: anchorId },
      'newer',
      1,
    );
    expect(older.items.map(({ id }) => id)).toEqual(['70000000-0000-4000-8000-000000000010']);
    expect(newer.items.map(({ id }) => id)).toEqual(['70000000-0000-4000-8000-000000000020']);
  });
});
