import type { UserMessage } from '../../domain/user-message';
import type {
  ClaimedUserMessageOutboxEvent,
  UserMessageOutboxEvent,
} from '../../domain/user-message-outbox-event';
import type { AppendUserMessageResult } from './conversation-repository';

export const USER_MESSAGE_OUTBOX_REPOSITORY = Symbol('USER_MESSAGE_OUTBOX_REPOSITORY');

export interface UserMessageOutboxRepository {
  enqueueWithUserMessage(
    message: UserMessage,
    event: UserMessageOutboxEvent,
  ): Promise<AppendUserMessageResult>;
  claimNext(input: {
    now: Date;
    leaseOwner: string;
    leaseExpiresAt: Date;
  }): Promise<ClaimedUserMessageOutboxEvent | null>;
  markCompleted(input: {
    eventId: string;
    leaseOwner: string;
    revision: number;
    completedAt: Date;
    purgeAt?: Date;
  }): Promise<boolean>;
  reschedule(input: {
    eventId: string;
    leaseOwner: string;
    revision: number;
    availableAt: Date;
    errorCode: string;
    updatedAt: Date;
  }): Promise<boolean>;
  markDeadLetter(input: {
    eventId: string;
    leaseOwner: string;
    revision: number;
    errorCode: string;
    updatedAt: Date;
    purgeAt?: Date;
  }): Promise<boolean>;
  deleteOwned(ownerId: string, conversationId?: string): Promise<number>;
}
