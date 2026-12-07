import { assertValidMessageContent, type UserMessage } from '../domain/user-message';
import { ConversationNotFoundError, IdempotencyConflictError } from './conversation.errors';
import type { Clock } from './ports/clock';
import type { ConversationRepository } from './ports/conversation-repository';
import type { IdGenerator } from './ports/id-generator';
import type { UserMessageObserver } from './ports/user-message-observer';
import type { UserMessageOutboxRepository } from './ports/user-message-outbox-repository';
import type { ImageAttachmentRepository } from './ports/image-attachment-repository';
import type { ConversationImageAttachment } from '../domain/image-attachment';
import { ImageAttachmentNotFoundError } from './image-attachment.errors';
import { USER_MESSAGE_CREATED_EVENT_TYPE } from '../domain/user-message-outbox-event';

export interface AppendUserMessageInput {
  ownerId: string;
  conversationId: string;
  clientMessageId: string;
  content?: string;
  imageAttachmentId?: string;
}

export interface AppendUserMessageOutput {
  created: boolean;
  message: UserMessage;
}

export class AppendUserMessageUseCase {
  constructor(
    private readonly repository: ConversationRepository,
    private readonly idGenerator: IdGenerator,
    private readonly clock: Clock,
    private readonly observer?: UserMessageObserver,
    private readonly delivery: 'direct' | 'outbox' = 'direct',
    private readonly outbox?: UserMessageOutboxRepository,
    private readonly attachments?: ImageAttachmentRepository,
  ) {}

  async execute(input: AppendUserMessageInput): Promise<AppendUserMessageOutput> {
    const content = input.content ?? '';
    assertValidMessageContent(content, input.imageAttachmentId !== undefined);
    const conversation = await this.repository.findOwnedById(input.conversationId, input.ownerId);
    if (conversation === null) {
      throw new ConversationNotFoundError();
    }
    const imageAttachment =
      input.imageAttachmentId === undefined
        ? undefined
        : await this.requireOwnedAttachment(
            input.imageAttachmentId,
            input.conversationId,
            input.ownerId,
          );

    const candidate: UserMessage = {
      id: this.idGenerator.generate(),
      ownerId: input.ownerId,
      conversationId: input.conversationId,
      clientMessageId: input.clientMessageId,
      role: 'user',
      content,
      ...(imageAttachment === undefined
        ? {}
        : {
            imageAttachment: {
              id: imageAttachment.id,
              mediaType: imageAttachment.mediaType,
              byteLength: imageAttachment.byteLength,
            },
          }),
      createdAt: this.clock.now(),
    };
    const result =
      this.delivery === 'outbox'
        ? await this.requireOutbox().enqueueWithUserMessage(candidate, {
            id: this.idGenerator.generate(),
            eventType: USER_MESSAGE_CREATED_EVENT_TYPE,
            schemaVersion: 1,
            messageId: candidate.id,
            conversationId: candidate.conversationId,
            ownerId: candidate.ownerId,
            status: 'pending',
            attemptCount: 0,
            availableAt: candidate.createdAt,
            createdAt: candidate.createdAt,
            updatedAt: candidate.createdAt,
            revision: 0,
          })
        : await this.repository.appendUserMessage(candidate);
    if (result.outcome === 'conflict') {
      throw new IdempotencyConflictError();
    }
    if (
      this.delivery === 'direct' &&
      result.outcome === 'created' &&
      this.repository.touchOwnedConversation !== undefined
    ) {
      await this.repository.touchOwnedConversation(
        input.conversationId,
        input.ownerId,
        result.message.createdAt,
      );
    }
    if (this.delivery === 'direct' && result.outcome === 'created' && this.observer !== undefined) {
      try {
        await this.observer.observe(result.message);
      } catch {
        // Memory is an optional post-persistence observer. Its failure must not alter chat writes.
      }
    }
    return { created: result.outcome === 'created', message: result.message };
  }

  private requireOutbox(): UserMessageOutboxRepository {
    if (this.outbox === undefined) throw new Error('Outbox delivery repository is unavailable');
    return this.outbox;
  }

  private async requireOwnedAttachment(
    attachmentId: string,
    conversationId: string,
    ownerId: string,
  ): Promise<ConversationImageAttachment> {
    if (this.attachments === undefined) throw new Error('Image attachment repository unavailable');
    const attachment = await this.attachments.findOwned(attachmentId, conversationId, ownerId);
    if (attachment === null) throw new ImageAttachmentNotFoundError();
    return attachment;
  }
}
