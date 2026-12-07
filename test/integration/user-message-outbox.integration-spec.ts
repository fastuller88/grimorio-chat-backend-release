import { getModelToken } from '@nestjs/mongoose';
import type { Model } from 'mongoose';

import { AppendUserMessageUseCase } from '../../src/modules/conversations/application/append-user-message.use-case';
import { IdempotencyConflictError } from '../../src/modules/conversations/application/conversation.errors';
import type { Clock } from '../../src/modules/conversations/application/ports/clock';
import {
  CONVERSATION_REPOSITORY,
  type ConversationRepository,
} from '../../src/modules/conversations/application/ports/conversation-repository';
import type { IdGenerator } from '../../src/modules/conversations/application/ports/id-generator';
import {
  USER_MESSAGE_OUTBOX_REPOSITORY,
  type UserMessageOutboxRepository,
} from '../../src/modules/conversations/application/ports/user-message-outbox-repository';
import { MessageDocument } from '../../src/modules/conversations/infrastructure/persistence/message.schema';
import { UserMessageOutboxDocument } from '../../src/modules/conversations/infrastructure/persistence/user-message-outbox.schema';
import { CreateConversationUseCase } from '../../src/modules/conversations/application/create-conversation.use-case';
import {
  closeTestApplication,
  createTestApplication,
  type TestApplication,
} from '../support/create-test-application';

describe('user-message transactional outbox', () => {
  let testApplication: TestApplication;
  let conversations: ConversationRepository;
  let outbox: UserMessageOutboxRepository;
  let messages: Model<MessageDocument>;
  let events: Model<UserMessageOutboxDocument>;
  let createConversation: CreateConversationUseCase;
  let conversationId: string;
  const now = new Date('2026-07-22T16:00:00.000Z');
  const clock: Clock = { now: () => now };

  beforeAll(async () => {
    testApplication = await createTestApplication();
    conversations = testApplication.app.get(CONVERSATION_REPOSITORY);
    outbox = testApplication.app.get(USER_MESSAGE_OUTBOX_REPOSITORY);
    messages = testApplication.app.get(getModelToken(MessageDocument.name));
    events = testApplication.app.get(getModelToken(UserMessageOutboxDocument.name));
    createConversation = testApplication.app.get(CreateConversationUseCase);
    await Promise.all([messages.init(), events.init()]);
  });

  beforeEach(async () => {
    await Promise.all([messages.deleteMany({}).exec(), events.deleteMany({}).exec()]);
    conversationId = (await createConversation.execute('synthetic-outbox-owner')).id;
  });

  afterAll(async () => closeTestApplication(testApplication));

  it('commits a new message and exactly one minimal event together, then keeps retries idempotent', async () => {
    const useCase = appendUseCase(sequenceIds('message-a', 'event-a'));
    const input = {
      ownerId: 'synthetic-outbox-owner',
      conversationId,
      clientMessageId: 'client-a',
      content: 'Recuerda esta preferencia sintética.',
    };
    await expect(useCase.execute(input)).resolves.toMatchObject({ created: true });
    await expect(
      appendUseCase(sequenceIds('message-b', 'event-b')).execute(input),
    ).resolves.toMatchObject({
      created: false,
      message: { id: 'message-a' },
    });
    expect(await messages.countDocuments()).toBe(1);
    expect(await events.countDocuments()).toBe(1);
    const event = await events.findById('event-a').lean().exec();
    expect(event).toMatchObject({
      eventType: 'conversation.user_message_created.v1',
      schemaVersion: 1,
      messageId: 'message-a',
      status: 'pending',
      attemptCount: 0,
    });
    const serialized = JSON.stringify(event);
    for (const forbidden of ['content', 'claim', 'subject', 'evidence', 'prompt', 'response'])
      expect(serialized).not.toContain(`"${forbidden}"`);
  });

  it('rolls back the message when the event insert fails', async () => {
    await seedEvent('existing-event', 'message-a', now);
    const useCase = appendUseCase(sequenceIds('message-a', 'new-event'));
    await expect(
      useCase.execute({
        ownerId: 'synthetic-outbox-owner',
        conversationId,
        clientMessageId: 'client-a',
        content: 'Recuerda esta preferencia sintética.',
      }),
    ).rejects.toBeInstanceOf(IdempotencyConflictError);
    expect(await messages.countDocuments({ _id: 'message-a' })).toBe(0);
    expect(await events.countDocuments()).toBe(1);
  });

  it('does not create an event when the message insert fails', async () => {
    await messages.create({
      _id: 'message-a',
      ownerId: 'another-owner',
      conversationId: 'another-conversation',
      clientMessageId: 'another-client',
      role: 'user',
      content: 'Synthetic collision.',
      createdAt: now,
    });
    await expect(
      appendUseCase(sequenceIds('message-a', 'event-a')).execute({
        ownerId: 'synthetic-outbox-owner',
        conversationId,
        clientMessageId: 'client-a',
        content: 'Recuerda esta preferencia sintética.',
      }),
    ).rejects.toBeInstanceOf(IdempotencyConflictError);
    expect(await events.countDocuments({ _id: 'event-a' })).toBe(0);
  });

  it('does not enqueue an event for conflicting client-message reuse', async () => {
    const useCase = appendUseCase(sequenceIds('message-a', 'event-a'));
    await useCase.execute({
      ownerId: 'synthetic-outbox-owner',
      conversationId,
      clientMessageId: 'client-a',
      content: 'Original synthetic content.',
    });
    await expect(
      appendUseCase(sequenceIds('message-b', 'event-b')).execute({
        ownerId: 'synthetic-outbox-owner',
        conversationId,
        clientMessageId: 'client-a',
        content: 'Changed synthetic content.',
      }),
    ).rejects.toBeInstanceOf(IdempotencyConflictError);
    expect(await events.countDocuments()).toBe(1);
  });

  it('grants one current lease, reclaims expiration, and rejects the stale lease revision', async () => {
    await seedEvent('event-a', 'message-a', now);
    const claims = await Promise.all([
      outbox.claimNext({ now, leaseOwner: 'worker-a', leaseExpiresAt: plus(now, 1_000) }),
      outbox.claimNext({ now, leaseOwner: 'worker-b', leaseExpiresAt: plus(now, 1_000) }),
    ]);
    expect(claims.filter((claim) => claim !== null)).toHaveLength(1);
    const first = claims.find((claim) => claim !== null)!;
    const second = await outbox.claimNext({
      now: plus(now, 1_001),
      leaseOwner: 'worker-c',
      leaseExpiresAt: plus(now, 2_000),
    });
    expect(second).toMatchObject({ id: first.id, leaseOwner: 'worker-c', attemptCount: 2 });
    await expect(
      outbox.markCompleted({
        eventId: first.id,
        leaseOwner: first.leaseOwner,
        revision: first.revision,
        completedAt: plus(now, 1_002),
      }),
    ).resolves.toBe(false);
  });

  it('claims deterministically by availableAt, createdAt, and id', async () => {
    await seedEvent('event-c', 'message-c', plus(now, 2));
    await seedEvent('event-b', 'message-b', now);
    await seedEvent('event-a', 'message-a', now);
    const claimed = [];
    for (let index = 0; index < 3; index += 1) {
      const event = await outbox.claimNext({
        now: plus(now, 3),
        leaseOwner: `worker-${index}`,
        leaseExpiresAt: plus(now, 10_000),
      });
      claimed.push(event?.id);
    }
    expect(claimed).toEqual(['event-a', 'event-b', 'event-c']);
  });

  it('creates only the three query-backed physical indexes', async () => {
    const indexes = await events.collection.indexes();
    expect(indexes.map(({ key }) => key)).toEqual(
      expect.arrayContaining([
        { _id: 1 },
        { eventType: 1, messageId: 1 },
        { status: 1, availableAt: 1, createdAt: 1, _id: 1 },
        { status: 1, leaseExpiresAt: 1 },
      ]),
    );
  });

  function appendUseCase(ids: IdGenerator): AppendUserMessageUseCase {
    return new AppendUserMessageUseCase(
      conversations,
      ids,
      clock,
      { observe: () => Promise.resolve({ type: 'processed' }) },
      'outbox',
      outbox,
    );
  }

  async function seedEvent(id: string, messageId: string, createdAt: Date): Promise<void> {
    await events.create({
      _id: id,
      eventType: 'conversation.user_message_created.v1',
      schemaVersion: 1,
      messageId,
      conversationId,
      ownerId: 'synthetic-outbox-owner',
      status: 'pending',
      attemptCount: 0,
      availableAt: createdAt,
      createdAt,
      updatedAt: createdAt,
      revision: 0,
    });
  }
});

function sequenceIds(...values: string[]): IdGenerator {
  let index = 0;
  return { generate: () => values[index++] ?? `unexpected-${index}` };
}

function plus(value: Date, milliseconds: number): Date {
  return new Date(value.getTime() + milliseconds);
}
