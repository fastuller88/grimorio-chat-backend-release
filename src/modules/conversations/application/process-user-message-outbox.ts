import type { Clock } from './ports/clock';
import type { ConversationRepository } from './ports/conversation-repository';
import type { IdGenerator } from './ports/id-generator';
import type {
  UserMessageObserver,
  UserMessageObservationOutcome,
} from './ports/user-message-observer';
import type { UserMessageOutboxRepository } from './ports/user-message-outbox-repository';

export interface UserMessageOutboxMetrics {
  claimed: number;
  completed: number;
  retried: number;
  deadLettered: number;
  leaseConflicts: number;
}

export class ProcessUserMessageOutbox {
  readonly metrics: UserMessageOutboxMetrics = {
    claimed: 0,
    completed: 0,
    retried: 0,
    deadLettered: 0,
    leaseConflicts: 0,
  };

  constructor(
    private readonly outbox: UserMessageOutboxRepository,
    private readonly conversations: ConversationRepository,
    private readonly observer: UserMessageObserver,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
    private readonly leaseDurationMs: number,
    private readonly maximumAttempts: number,
    private readonly backoffMs: number,
    private readonly completedRetentionMs = 0,
    private readonly deadLetterRetentionMs = 0,
  ) {}

  async processOne(): Promise<boolean> {
    const now = this.clock.now();
    const leaseOwner = this.ids.generate();
    const event = await this.outbox.claimNext({
      now,
      leaseOwner,
      leaseExpiresAt: new Date(now.getTime() + this.leaseDurationMs),
    });
    if (event === null) return false;
    this.metrics.claimed += 1;
    const message = await this.conversations.findOwnedUserMessageById(
      event.messageId,
      event.conversationId,
      event.ownerId,
    );
    if (message === null) {
      await this.deadLetter(event, 'message_missing');
      return true;
    }
    if (message.ownerId !== event.ownerId || message.conversationId !== event.conversationId) {
      await this.deadLetter(event, 'scope_inconsistent');
      return true;
    }
    let outcome: UserMessageObservationOutcome;
    try {
      outcome = await this.observer.observe(message, {
        attemptKey: `${event.id}:${event.attemptCount}`,
      });
    } catch {
      outcome = { type: 'transient_failure', code: 'transport' };
    }
    await this.transition(event, outcome);
    return true;
  }

  private async transition(
    event: Awaited<ReturnType<UserMessageOutboxRepository['claimNext']>> & {},
    outcome: UserMessageObservationOutcome,
  ): Promise<void> {
    if (
      outcome.type === 'processed' ||
      outcome.type === 'skipped' ||
      outcome.type === 'ineligible' ||
      outcome.type === 'semantic_terminal'
    ) {
      const changed = await this.outbox.markCompleted({
        eventId: event.id,
        leaseOwner: event.leaseOwner,
        revision: event.revision,
        completedAt: this.clock.now(),
        ...(this.completedRetentionMs <= 0
          ? {}
          : { purgeAt: new Date(this.clock.now().getTime() + this.completedRetentionMs) }),
      });
      if (changed) this.metrics.completed += 1;
      else this.metrics.leaseConflicts += 1;
      return;
    }
    if (outcome.type === 'transient_failure' && event.attemptCount < this.maximumAttempts) {
      const updatedAt = this.clock.now();
      const changed = await this.outbox.reschedule({
        eventId: event.id,
        leaseOwner: event.leaseOwner,
        revision: event.revision,
        availableAt: new Date(updatedAt.getTime() + this.backoffMs * event.attemptCount),
        errorCode: outcome.code,
        updatedAt,
      });
      if (changed) this.metrics.retried += 1;
      else this.metrics.leaseConflicts += 1;
      return;
    }
    let code = 'terminal_failure';
    if (outcome.type === 'transient_failure') code = 'maximum_attempts_exceeded';
    if (outcome.type === 'integrity_failure' || outcome.type === 'terminal_failure')
      code = outcome.code;
    await this.deadLetter(event, code);
  }

  private async deadLetter(
    event: NonNullable<Awaited<ReturnType<UserMessageOutboxRepository['claimNext']>>>,
    errorCode: string,
  ): Promise<void> {
    const changed = await this.outbox.markDeadLetter({
      eventId: event.id,
      leaseOwner: event.leaseOwner,
      revision: event.revision,
      errorCode,
      updatedAt: this.clock.now(),
      ...(this.deadLetterRetentionMs <= 0
        ? {}
        : { purgeAt: new Date(this.clock.now().getTime() + this.deadLetterRetentionMs) }),
    });
    if (changed) this.metrics.deadLettered += 1;
    else this.metrics.leaseConflicts += 1;
  }
}
