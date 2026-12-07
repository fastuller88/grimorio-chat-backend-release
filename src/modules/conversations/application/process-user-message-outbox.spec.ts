import type { UserMessage } from '../domain/user-message';
import type { ClaimedUserMessageOutboxEvent } from '../domain/user-message-outbox-event';
import { ProcessUserMessageOutbox } from './process-user-message-outbox';
import type { Clock } from './ports/clock';
import type { ConversationRepository, MessagePage } from './ports/conversation-repository';
import type {
  UserMessageObservationOutcome,
  UserMessageObserver,
} from './ports/user-message-observer';
import type { UserMessageOutboxRepository } from './ports/user-message-outbox-repository';

const baseTime = new Date('2026-07-22T16:00:00.000Z');
const message: UserMessage = {
  id: 'message-a',
  ownerId: 'synthetic-owner',
  conversationId: 'synthetic-conversation',
  clientMessageId: 'synthetic-client',
  role: 'user',
  content: 'Synthetic durable signal.',
  createdAt: baseTime,
};

describe('ProcessUserMessageOutbox', () => {
  it.each([
    [{ type: 'processed' }, 'completed'],
    [{ type: 'skipped' }, 'completed'],
    [{ type: 'ineligible' }, 'completed'],
    [{ type: 'semantic_terminal' }, 'completed'],
    [{ type: 'terminal_failure', code: 'bad_request' }, 'dead_letter'],
    [{ type: 'terminal_failure', code: 'schema_invalid' }, 'dead_letter'],
    [{ type: 'terminal_failure', code: 'refusal' }, 'dead_letter'],
    [{ type: 'terminal_failure', code: 'truncated' }, 'dead_letter'],
  ] as const)('classifies %j as %s without indiscriminate retries', async (outcome, expected) => {
    const fixture = createFixture(outcome);
    await expect(fixture.processor.processOne()).resolves.toBe(true);
    expect(fixture.outbox.transition).toBe(expected);
  });

  it.each(['timeout', 'rate_limited', 'provider_unavailable'] as const)(
    'reschedules transient %s with bounded deterministic backoff',
    async (code) => {
      const fixture = createFixture({ type: 'transient_failure', code });
      await fixture.processor.processOne();
      expect(fixture.outbox.transition).toBe('retry');
      expect(fixture.outbox.availableAt).toEqual(new Date(baseTime.getTime() + 1_000));
    },
  );

  it('dead-letters a transient failure at the maximum attempt', async () => {
    const fixture = createFixture({ type: 'transient_failure', code: 'timeout' }, 3);
    await fixture.processor.processOne();
    expect(fixture.outbox.transition).toBe('dead_letter');
    expect(fixture.outbox.errorCode).toBe('maximum_attempts_exceeded');
  });

  it('dead-letters an absent durable message without observing', async () => {
    const fixture = createFixture({ type: 'processed' }, 1, null);
    await fixture.processor.processOne();
    expect(fixture.observerCalls).toBe(0);
    expect(fixture.outbox.errorCode).toBe('message_missing');
  });

  it('dead-letters a durable message whose loaded scope is inconsistent', async () => {
    const fixture = createFixture({ type: 'processed' }, 1, {
      ...message,
      conversationId: 'foreign-conversation',
    });
    await fixture.processor.processOne();
    expect(fixture.observerCalls).toBe(0);
    expect(fixture.outbox.errorCode).toBe('scope_inconsistent');
  });

  it('contains an observer exception as a transient transport retry', async () => {
    const fixture = createFixture({ type: 'processed' });
    fixture.observer.observe = () => Promise.reject(new Error('synthetic disconnect'));
    await fixture.processor.processOne();
    expect(fixture.outbox.transition).toBe('retry');
    expect(fixture.outbox.errorCode).toBe('transport');
  });

  it('allows redelivery after a simulated crash and relies on downstream idempotency', async () => {
    let effectCount = 0;
    const applied = new Set<string>();
    const observer: UserMessageObserver = {
      observe: (input) => {
        if (!applied.has(input.id)) {
          applied.add(input.id);
          effectCount += 1;
        }
        return Promise.resolve({ type: 'processed' });
      },
    };
    const first = createFixture({ type: 'processed' }, 1, message, observer);
    first.outbox.failCompletion = true;
    await first.processor.processOne();
    expect(effectCount).toBe(1);
    expect(first.outbox.transition).toBe('completion_conflict');
    const second = createFixture({ type: 'processed' }, 2, message, observer);
    await second.processor.processOne();
    expect(effectCount).toBe(1);
    expect(second.outbox.transition).toBe('completed');
  });

  it('claims at most one event per processOne call', async () => {
    const fixture = createFixture({ type: 'processed' });
    await fixture.processor.processOne();
    expect(fixture.outbox.claimCalls).toBe(1);
  });
});

function createFixture(
  outcome: UserMessageObservationOutcome,
  attemptCount = 1,
  durableMessage: UserMessage | null = message,
  suppliedObserver?: UserMessageObserver,
): {
  processor: ProcessUserMessageOutbox;
  outbox: StubOutbox;
  observer: UserMessageObserver;
  readonly observerCalls: number;
} {
  const outbox = new StubOutbox(attemptCount);
  let observerCalls = 0;
  const observer =
    suppliedObserver ??
    ({
      observe: () => {
        observerCalls += 1;
        return Promise.resolve(outcome);
      },
    } satisfies UserMessageObserver);
  const repository = new StubConversations(durableMessage);
  const clock: Clock = { now: () => baseTime };
  const processor = new ProcessUserMessageOutbox(
    outbox,
    repository,
    observer,
    clock,
    { generate: () => 'lease-owner' },
    30_000,
    3,
    1_000,
  );
  return {
    processor,
    outbox,
    observer,
    get observerCalls() {
      return observerCalls;
    },
  };
}

class StubOutbox implements UserMessageOutboxRepository {
  transition = 'none';
  errorCode?: string;
  availableAt?: Date;
  claimCalls = 0;
  failCompletion = false;
  constructor(private readonly attemptCount: number) {}
  enqueueWithUserMessage(): never {
    throw new Error('not used');
  }
  claimNext(): Promise<ClaimedUserMessageOutboxEvent | null> {
    this.claimCalls += 1;
    return Promise.resolve({
      id: 'event-a',
      eventType: 'conversation.user_message_created.v1',
      schemaVersion: 1,
      messageId: message.id,
      conversationId: message.conversationId,
      ownerId: message.ownerId,
      status: 'processing',
      attemptCount: this.attemptCount,
      availableAt: baseTime,
      createdAt: baseTime,
      updatedAt: baseTime,
      revision: this.attemptCount,
      leaseOwner: 'lease-owner',
      leaseExpiresAt: new Date(baseTime.getTime() + 30_000),
    });
  }
  markCompleted(): Promise<boolean> {
    this.transition = this.failCompletion ? 'completion_conflict' : 'completed';
    return Promise.resolve(!this.failCompletion);
  }
  reschedule(input: { availableAt: Date; errorCode: string }): Promise<boolean> {
    this.transition = 'retry';
    this.availableAt = input.availableAt;
    this.errorCode = input.errorCode;
    return Promise.resolve(true);
  }
  markDeadLetter(input: { errorCode: string }): Promise<boolean> {
    this.transition = 'dead_letter';
    this.errorCode = input.errorCode;
    return Promise.resolve(true);
  }
  deleteOwned(): Promise<number> {
    return Promise.resolve(0);
  }
}

class StubConversations implements ConversationRepository {
  constructor(private readonly durableMessage: UserMessage | null) {}
  create(): Promise<void> {
    return Promise.resolve();
  }
  listOwnedConversations(): Promise<[]> {
    return Promise.resolve([]);
  }
  findOwnedById(): Promise<null> {
    return Promise.resolve(null);
  }
  appendUserMessage(): never {
    throw new Error('not used');
  }
  findLatestOwnedUserMessage(): Promise<UserMessage | null> {
    return Promise.resolve(null);
  }
  findOwnedUserMessageById(): Promise<UserMessage | null> {
    return Promise.resolve(this.durableMessage);
  }
  listOwnedMessages(): Promise<MessagePage> {
    return Promise.resolve({ items: [], nextPosition: null });
  }
  listRecentOwnedMessages(): Promise<[]> {
    return Promise.resolve([]);
  }
}
