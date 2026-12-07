export const USER_MESSAGE_CREATED_EVENT_TYPE = 'conversation.user_message_created.v1' as const;

export type UserMessageOutboxStatus = 'pending' | 'processing' | 'completed' | 'dead_letter';

export interface UserMessageOutboxEvent {
  readonly id: string;
  readonly eventType: typeof USER_MESSAGE_CREATED_EVENT_TYPE;
  readonly schemaVersion: 1;
  readonly messageId: string;
  readonly conversationId: string;
  readonly ownerId: string;
  readonly status: UserMessageOutboxStatus;
  readonly attemptCount: number;
  readonly availableAt: Date;
  readonly createdAt: Date;
  readonly updatedAt: Date;
  readonly revision: number;
  readonly leaseOwner?: string;
  readonly leaseExpiresAt?: Date;
  readonly errorCode?: string;
  readonly completedAt?: Date;
  readonly purgeAt?: Date;
}

export interface ClaimedUserMessageOutboxEvent extends UserMessageOutboxEvent {
  readonly status: 'processing';
  readonly leaseOwner: string;
  readonly leaseExpiresAt: Date;
}
