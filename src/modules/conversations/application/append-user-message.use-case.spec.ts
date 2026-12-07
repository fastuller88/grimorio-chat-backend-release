import type { Conversation } from '../domain/conversation';
import type { UserMessage } from '../domain/user-message';
import { AppendUserMessageUseCase } from './append-user-message.use-case';
import { ConversationNotFoundError, IdempotencyConflictError } from './conversation.errors';
import type { Clock } from './ports/clock';
import type {
  AppendUserMessageResult,
  ConversationRepository,
  MessagePage,
} from './ports/conversation-repository';
import type { IdGenerator } from './ports/id-generator';
import type { UserMessageObserver } from './ports/user-message-observer';
import type { UserMessageOutboxRepository } from './ports/user-message-outbox-repository';
import type { ImageAttachmentRepository } from './ports/image-attachment-repository';
import { ImageAttachmentNotFoundError } from './image-attachment.errors';

class StubRepository implements ConversationRepository {
  conversation: Conversation | null = {
    id: 'conversation-1',
    ownerId: 'owner-a',
    createdAt: new Date('2026-07-17T00:00:00.000Z'),
  };
  appendResult: AppendUserMessageResult = { outcome: 'conflict' };
  appended?: UserMessage;

  create(): Promise<void> {
    return Promise.resolve();
  }

  listOwnedConversations(): Promise<Conversation[]> {
    return Promise.resolve([]);
  }

  findOwnedById(): Promise<Conversation | null> {
    return Promise.resolve(this.conversation);
  }

  appendUserMessage(message: UserMessage): Promise<AppendUserMessageResult> {
    this.appended = message;
    return Promise.resolve(this.appendResult);
  }

  findLatestOwnedUserMessage(): Promise<UserMessage | null> {
    return Promise.resolve(null);
  }

  findOwnedUserMessageById(): Promise<UserMessage | null> {
    return Promise.resolve(null);
  }

  listOwnedMessages(): Promise<MessagePage> {
    return Promise.resolve({ items: [], nextPosition: null });
  }

  listRecentOwnedMessages(): Promise<UserMessage[]> {
    return Promise.resolve([]);
  }
}

describe('AppendUserMessageUseCase', () => {
  const clock: Clock = { now: () => new Date('2026-07-17T01:00:00.000Z') };
  const idGenerator: IdGenerator = { generate: () => 'message-1' };

  it('returns the existing message for an equivalent retry', async () => {
    const repository = new StubRepository();
    const existing: UserMessage = {
      id: 'existing-message',
      ownerId: 'owner-a',
      conversationId: 'conversation-1',
      clientMessageId: 'client-1',
      role: 'user',
      content: 'hello',
      createdAt: new Date('2026-07-17T00:30:00.000Z'),
    };
    repository.appendResult = { outcome: 'existing', message: existing };
    const useCase = new AppendUserMessageUseCase(repository, idGenerator, clock);

    await expect(
      useCase.execute({
        ownerId: 'owner-a',
        conversationId: 'conversation-1',
        clientMessageId: 'client-1',
        content: 'hello',
      }),
    ).resolves.toEqual({ created: false, message: existing });
  });

  it('returns the same not-found behavior for an unavailable owned conversation', async () => {
    const repository = new StubRepository();
    repository.conversation = null;
    const useCase = new AppendUserMessageUseCase(repository, idGenerator, clock);

    await expect(
      useCase.execute({
        ownerId: 'owner-b',
        conversationId: 'conversation-1',
        clientMessageId: 'client-1',
        content: 'hello',
      }),
    ).rejects.toBeInstanceOf(ConversationNotFoundError);
  });

  it('keeps the durable conversation result when the memory observer fails', async () => {
    const repository = new StubRepository();
    const created: UserMessage = {
      id: 'message-1',
      ownerId: 'owner-a',
      conversationId: 'conversation-1',
      clientMessageId: 'client-1',
      role: 'user',
      content: 'Recuerda esta preferencia',
      createdAt: clock.now(),
    };
    repository.appendResult = { outcome: 'created', message: created };
    const observer: UserMessageObserver = {
      observe: () => Promise.reject(new Error('memory unavailable')),
    };
    const useCase = new AppendUserMessageUseCase(repository, idGenerator, clock, observer);

    await expect(
      useCase.execute({
        ownerId: 'owner-a',
        conversationId: 'conversation-1',
        clientMessageId: 'client-1',
        content: created.content,
      }),
    ).resolves.toEqual({ created: true, message: created });
  });

  it('rejects semantic reuse of a client message identifier', async () => {
    const repository = new StubRepository();
    const useCase = new AppendUserMessageUseCase(repository, idGenerator, clock);

    await expect(
      useCase.execute({
        ownerId: 'owner-a',
        conversationId: 'conversation-1',
        clientMessageId: 'client-1',
        content: 'changed',
      }),
    ).rejects.toBeInstanceOf(IdempotencyConflictError);
  });

  it('associates only an image owned by the same conversation and owner', async () => {
    const repository = new StubRepository();
    repository.appendResult = {
      outcome: 'created',
      message: {} as UserMessage,
    };
    const attachments = {
      findOwned: jest.fn().mockResolvedValue({
        id: 'attachment-1',
        ownerId: 'owner-a',
        conversationId: 'conversation-1',
        clientAttachmentId: 'client-attachment-1',
        mediaType: 'image/png',
        byteLength: 12,
        sha256: 'a'.repeat(64),
        bytes: Buffer.alloc(12),
        createdAt: clock.now(),
      }),
    } as unknown as ImageAttachmentRepository;
    const useCase = new AppendUserMessageUseCase(
      repository,
      idGenerator,
      clock,
      undefined,
      'direct',
      undefined,
      attachments,
    );

    await useCase.execute({
      ownerId: 'owner-a',
      conversationId: 'conversation-1',
      clientMessageId: 'client-1',
      content: '¿Qué observas?',
      imageAttachmentId: 'attachment-1',
    });

    expect(attachments.findOwned).toHaveBeenCalledWith('attachment-1', 'conversation-1', 'owner-a');
    expect(repository.appended?.imageAttachment).toEqual({
      id: 'attachment-1',
      mediaType: 'image/png',
      byteLength: 12,
    });
  });

  it('accepts an owned image without inventing message text', async () => {
    const repository = new StubRepository();
    repository.appendResult = { outcome: 'created', message: {} as UserMessage };
    const attachments = {
      findOwned: jest.fn().mockResolvedValue({
        id: 'attachment-1',
        ownerId: 'owner-a',
        conversationId: 'conversation-1',
        clientAttachmentId: 'client-attachment-1',
        mediaType: 'image/png',
        byteLength: 12,
        sha256: 'a'.repeat(64),
        bytes: Buffer.alloc(12),
        createdAt: clock.now(),
      }),
    } as unknown as ImageAttachmentRepository;
    const useCase = new AppendUserMessageUseCase(
      repository,
      idGenerator,
      clock,
      undefined,
      'direct',
      undefined,
      attachments,
    );

    await useCase.execute({
      ownerId: 'owner-a',
      conversationId: 'conversation-1',
      clientMessageId: 'client-image-only',
      imageAttachmentId: 'attachment-1',
    });

    expect(repository.appended?.content).toBe('');
    expect(repository.appended?.imageAttachment?.id).toBe('attachment-1');
  });

  it('rejects a message without text or an image', async () => {
    const useCase = new AppendUserMessageUseCase(new StubRepository(), idGenerator, clock);

    await expect(
      useCase.execute({
        ownerId: 'owner-a',
        conversationId: 'conversation-1',
        clientMessageId: 'client-empty',
      }),
    ).rejects.toThrow('Invalid user message content');
  });

  it('does not enumerate a foreign image attachment', async () => {
    const repository = new StubRepository();
    const attachments = {
      findOwned: () => Promise.resolve(null),
    } as unknown as ImageAttachmentRepository;
    const useCase = new AppendUserMessageUseCase(
      repository,
      idGenerator,
      clock,
      undefined,
      'direct',
      undefined,
      attachments,
    );

    await expect(
      useCase.execute({
        ownerId: 'owner-a',
        conversationId: 'conversation-1',
        clientMessageId: 'client-1',
        content: '¿Qué observas?',
        imageAttachmentId: 'foreign-attachment',
      }),
    ).rejects.toBeInstanceOf(ImageAttachmentNotFoundError);
  });

  it('returns after transactional enqueue without awaiting a slow observer in outbox mode', async () => {
    const repository = new StubRepository();
    const created: UserMessage = {
      id: 'message-1',
      ownerId: 'owner-a',
      conversationId: 'conversation-1',
      clientMessageId: 'client-1',
      role: 'user',
      content: 'Recuerda esta preferencia',
      createdAt: clock.now(),
    };
    let observerCalled = false;
    const observer: UserMessageObserver = {
      observe: async () => {
        observerCalled = true;
        await new Promise(() => undefined);
        return { type: 'processed' };
      },
    };
    const outbox = {
      enqueueWithUserMessage: () => Promise.resolve({ outcome: 'created', message: created }),
    } as unknown as UserMessageOutboxRepository;
    const useCase = new AppendUserMessageUseCase(
      repository,
      idGenerator,
      clock,
      observer,
      'outbox',
      outbox,
    );

    const startedAt = Date.now();
    await expect(
      useCase.execute({
        ownerId: 'owner-a',
        conversationId: 'conversation-1',
        clientMessageId: 'client-1',
        content: created.content,
      }),
    ).resolves.toEqual({ created: true, message: created });
    expect(Date.now() - startedAt).toBeLessThan(100);
    expect(observerCalled).toBe(false);
  });
});
