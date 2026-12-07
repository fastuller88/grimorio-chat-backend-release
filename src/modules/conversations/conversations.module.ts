import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { IdentityModule } from '../identity/identity.module';
import { ConversationsController } from './api/conversations.controller';
import { BootstrapController } from './api/bootstrap.controller';
import { ImageAttachmentsController } from './api/image-attachments.controller';
import { MessageCursorCodec } from './api/message-cursor.codec';
import { ConversationCursorCodec } from './api/conversation-cursor.codec';
import { TimelineCursorCodec } from './api/timeline-cursor.codec';
import { TimelineContextCursorCodec } from './api/timeline-context-cursor.codec';
import { SavedResponseCursorCodec } from './api/saved-response-cursor.codec';
import { SavedResponsesController } from './api/saved-responses.controller';
import { AppendUserMessageUseCase } from './application/append-user-message.use-case';
import { BootstrapConversationUseCase } from './application/bootstrap-conversation.use-case';
import { CancelAssistantResponseUseCase } from './application/cancel-assistant-response.use-case';
import { CreateConversationUseCase } from './application/create-conversation.use-case';
import { CreateAssistantResponseUseCase } from './application/create-assistant-response.use-case';
import {
  GRIMORIO_SCOPE_RESOLVER,
  type GrimorioScopeResolverPort,
} from './application/grimorio-scope-resolver.port';
import { RepositoryGrimorioScopeResolver } from './application/repository-grimorio-scope-resolver';
import { DeleteOwnedConversationUseCase } from './application/delete-owned-conversation.use-case';
import { GetAssistantResponseUseCase } from './application/get-assistant-response.use-case';
import { SaveAssistantResponseUseCase } from './application/save-assistant-response.use-case';
import { UnsaveAssistantResponseUseCase } from './application/unsave-assistant-response.use-case';
import { ListSavedResponsesUseCase } from './application/list-saved-responses.use-case';
import { GetConversationUseCase } from './application/get-conversation.use-case';
import { GetOrCreateCanonicalConversationUseCase } from './application/get-or-create-canonical-conversation.use-case';
import { ListMessagesUseCase } from './application/list-messages.use-case';
import { ListConversationsUseCase } from './application/list-conversations.use-case';
import { ListConversationTimelineUseCase } from './application/list-conversation-timeline.use-case';
import { GetTimelineContextUseCase } from './application/get-timeline-context.use-case';
import {
  CONVERSATION_TIMELINE_REPOSITORY,
  type ConversationTimelineRepository,
} from './application/ports/conversation-timeline-repository';
import {
  OWNED_USER_MESSAGE_READER,
  RepositoryOwnedUserMessageReader,
} from './application/owned-user-message-reader';
import {
  OWNED_CONVERSATION_HISTORY_READER,
  RepositoryOwnedConversationHistoryReader,
  type OwnedConversationHistoryReader,
} from './application/owned-conversation-history-reader';
import {
  OWNED_CONVERSATION_USAGE_READER,
  RepositoryOwnedConversationUsageReader,
  type OwnedConversationUsageReader,
} from './application/owned-conversation-usage-reader';
import {
  ASSISTANT_RESPONSE_REPOSITORY,
  type ActiveAssistantResponseReader,
  type AssistantResponseRepository,
} from './application/ports/assistant-response-repository';
import { CLOCK, type Clock } from './application/ports/clock';
import {
  type CanonicalConversationRepository,
  CONVERSATION_REPOSITORY,
  type ConversationRepository,
} from './application/ports/conversation-repository';
import { ID_GENERATOR, type IdGenerator } from './application/ports/id-generator';
import {
  GRIMORIO_LINEAGE_REPOSITORY,
  type GrimorioLineageRepository,
} from './application/ports/grimorio-lineage-repository';
import {
  USER_MESSAGE_OBSERVER,
  type UserMessageObserver,
} from './application/ports/user-message-observer';
import {
  OWNED_CONVERSATION_DELETION_PORT,
  type OwnedConversationDeletionPort,
} from './application/ports/owned-conversation-deletion.port';
import {
  AssistantResponseDocument,
  AssistantResponseSchema,
} from './infrastructure/persistence/assistant-response.schema';
import {
  ConversationDocument,
  ConversationSchema,
} from './infrastructure/persistence/conversation.schema';
import { MessageDocument, MessageSchema } from './infrastructure/persistence/message.schema';
import {
  GrimorioLineageDocument,
  GrimorioLineageSchema,
} from './infrastructure/persistence/grimorio-lineage.schema';
import { MongooseConversationRepository } from './infrastructure/persistence/mongoose-conversation.repository';
import { MongooseConversationTimelineRepository } from './infrastructure/persistence/mongoose-conversation-timeline.repository';
import { MongooseAssistantResponseRepository } from './infrastructure/persistence/mongoose-assistant-response.repository';
import {
  SavedResponseDocument,
  SavedResponseSchema,
} from './infrastructure/persistence/saved-response.schema';
import { MongooseSavedResponseRepository } from './infrastructure/persistence/mongoose-saved-response.repository';
import {
  SAVED_RESPONSE_REPOSITORY,
  type SavedResponseRepository,
} from './application/ports/saved-response-repository';
import { MongooseOwnedConversationDeletionAdapter } from './infrastructure/persistence/mongoose-owned-conversation-deletion.adapter';
import { MongooseGrimorioLineageRepository } from './infrastructure/persistence/mongoose-grimorio-lineage.repository';
import { RandomIdGenerator } from './infrastructure/system/random-id-generator';
import { SystemClock } from './infrastructure/system/system-clock';
import { WebReadinessIndexGuard } from './infrastructure/system/web-readiness-index.guard';
import {
  UserMessageOutboxDocument,
  UserMessageOutboxSchema,
} from './infrastructure/persistence/user-message-outbox.schema';
import { MongooseUserMessageOutboxRepository } from './infrastructure/persistence/mongoose-user-message-outbox.repository';
import {
  USER_MESSAGE_OUTBOX_REPOSITORY,
  type UserMessageOutboxRepository,
} from './application/ports/user-message-outbox-repository';
import { ProcessUserMessageOutbox } from './application/process-user-message-outbox';
import { UserMessageOutboxWorker } from './infrastructure/system/user-message-outbox-worker';
import { ConfigService } from '@nestjs/config';
import type { Environment } from '../../config/environment';
import { CONTINUITY_CHAPTER_STORE } from './application/continuity-chapter-store.port';
import {
  ContinuityChapterSetDocument,
  ContinuityChapterSetSchema,
} from './infrastructure/persistence/continuity-chapter-set.schema';
import { MongooseContinuityChapterStore } from './infrastructure/persistence/mongoose-continuity-chapter.store';
import {
  ImageAttachmentDocument,
  ImageAttachmentSchema,
} from './infrastructure/persistence/image-attachment.schema';
import { MongooseImageAttachmentRepository } from './infrastructure/persistence/mongoose-image-attachment.repository';
import {
  IMAGE_ATTACHMENT_REPOSITORY,
  type ImageAttachmentRepository,
} from './application/ports/image-attachment-repository';
import { CreateImageAttachmentUseCase } from './application/create-image-attachment.use-case';
import { GetImageAttachmentUseCase } from './application/get-image-attachment.use-case';
import { InferenceModule } from '../inference/inference.module';
import {
  SABIO_RUNTIME_PROFILE,
  type SabioRuntimeProfile,
} from '../inference/application/sabio-runtime-profile';

@Module({
  imports: [
    IdentityModule,
    InferenceModule,
    MongooseModule.forFeature([
      { name: ConversationDocument.name, schema: ConversationSchema },
      { name: MessageDocument.name, schema: MessageSchema },
      { name: AssistantResponseDocument.name, schema: AssistantResponseSchema },
      { name: SavedResponseDocument.name, schema: SavedResponseSchema },
      { name: GrimorioLineageDocument.name, schema: GrimorioLineageSchema },
      { name: UserMessageOutboxDocument.name, schema: UserMessageOutboxSchema },
      { name: ContinuityChapterSetDocument.name, schema: ContinuityChapterSetSchema },
      { name: ImageAttachmentDocument.name, schema: ImageAttachmentSchema },
    ]),
  ],
  controllers: [
    ConversationsController,
    BootstrapController,
    ImageAttachmentsController,
    SavedResponsesController,
  ],
  providers: [
    WebReadinessIndexGuard,
    MessageCursorCodec,
    ConversationCursorCodec,
    TimelineCursorCodec,
    TimelineContextCursorCodec,
    SavedResponseCursorCodec,
    { provide: CONVERSATION_REPOSITORY, useClass: MongooseConversationRepository },
    { provide: USER_MESSAGE_OUTBOX_REPOSITORY, useClass: MongooseUserMessageOutboxRepository },
    { provide: GRIMORIO_LINEAGE_REPOSITORY, useClass: MongooseGrimorioLineageRepository },
    { provide: CONVERSATION_TIMELINE_REPOSITORY, useClass: MongooseConversationTimelineRepository },
    { provide: ASSISTANT_RESPONSE_REPOSITORY, useClass: MongooseAssistantResponseRepository },
    { provide: SAVED_RESPONSE_REPOSITORY, useClass: MongooseSavedResponseRepository },
    { provide: CONTINUITY_CHAPTER_STORE, useClass: MongooseContinuityChapterStore },
    { provide: IMAGE_ATTACHMENT_REPOSITORY, useClass: MongooseImageAttachmentRepository },
    {
      provide: CreateImageAttachmentUseCase,
      inject: [CONVERSATION_REPOSITORY, IMAGE_ATTACHMENT_REPOSITORY, ID_GENERATOR, CLOCK],
      useFactory: (
        conversations: ConversationRepository,
        attachments: ImageAttachmentRepository,
        ids: IdGenerator,
        clock: Clock,
      ) => new CreateImageAttachmentUseCase(conversations, attachments, ids, clock),
    },
    {
      provide: GetImageAttachmentUseCase,
      inject: [IMAGE_ATTACHMENT_REPOSITORY],
      useFactory: (attachments: ImageAttachmentRepository) =>
        new GetImageAttachmentUseCase(attachments),
    },
    {
      provide: ListConversationTimelineUseCase,
      inject: [CONVERSATION_REPOSITORY, CONVERSATION_TIMELINE_REPOSITORY],
      useFactory: (
        conversations: ConversationRepository,
        timeline: ConversationTimelineRepository,
      ) => new ListConversationTimelineUseCase(conversations, timeline),
    },
    {
      provide: GetTimelineContextUseCase,
      inject: [CONVERSATION_TIMELINE_REPOSITORY],
      useFactory: (timeline: ConversationTimelineRepository) =>
        new GetTimelineContextUseCase(timeline),
    },
    {
      provide: OWNED_CONVERSATION_DELETION_PORT,
      useClass: MongooseOwnedConversationDeletionAdapter,
    },
    { provide: ID_GENERATOR, useClass: RandomIdGenerator },
    { provide: CLOCK, useClass: SystemClock },
    {
      provide: GRIMORIO_SCOPE_RESOLVER,
      inject: [GRIMORIO_LINEAGE_REPOSITORY, CONVERSATION_REPOSITORY, ID_GENERATOR, CLOCK],
      useFactory: (
        lineages: GrimorioLineageRepository,
        conversations: ConversationRepository,
        ids: IdGenerator,
        clock: Clock,
      ): GrimorioScopeResolverPort =>
        new RepositoryGrimorioScopeResolver(lineages, conversations, ids, clock),
    },
    {
      provide: CreateConversationUseCase,
      inject: [CONVERSATION_REPOSITORY, ID_GENERATOR, CLOCK, GRIMORIO_SCOPE_RESOLVER],
      useFactory: (
        repository: ConversationRepository,
        idGenerator: IdGenerator,
        clock: Clock,
        scopes: GrimorioScopeResolverPort,
      ) => new CreateConversationUseCase(repository, idGenerator, clock, scopes),
    },
    {
      provide: GetConversationUseCase,
      inject: [CONVERSATION_REPOSITORY],
      useFactory: (repository: ConversationRepository) => new GetConversationUseCase(repository),
    },
    {
      provide: GetOrCreateCanonicalConversationUseCase,
      inject: [CONVERSATION_REPOSITORY, ID_GENERATOR, CLOCK, GRIMORIO_SCOPE_RESOLVER],
      useFactory: (
        repository: CanonicalConversationRepository,
        ids: IdGenerator,
        clock: Clock,
        scopes: GrimorioScopeResolverPort,
      ) => new GetOrCreateCanonicalConversationUseCase(repository, ids, clock, scopes),
    },
    {
      provide: BootstrapConversationUseCase,
      inject: [
        GetOrCreateCanonicalConversationUseCase,
        CONVERSATION_TIMELINE_REPOSITORY,
        ASSISTANT_RESPONSE_REPOSITORY,
      ],
      useFactory: (
        canonical: GetOrCreateCanonicalConversationUseCase,
        timeline: ConversationTimelineRepository,
        responses: ActiveAssistantResponseReader,
      ) => new BootstrapConversationUseCase(canonical, timeline, responses),
    },
    {
      provide: AppendUserMessageUseCase,
      inject: [
        CONVERSATION_REPOSITORY,
        ID_GENERATOR,
        CLOCK,
        USER_MESSAGE_OBSERVER,
        ConfigService,
        USER_MESSAGE_OUTBOX_REPOSITORY,
        IMAGE_ATTACHMENT_REPOSITORY,
      ],
      useFactory: (
        repository: ConversationRepository,
        idGenerator: IdGenerator,
        clock: Clock,
        observer: UserMessageObserver,
        config: ConfigService<Environment, true>,
        outbox: UserMessageOutboxRepository,
        attachments: ImageAttachmentRepository,
      ) =>
        new AppendUserMessageUseCase(
          repository,
          idGenerator,
          clock,
          observer,
          config.get('MEMORY_EVOLUTION_DELIVERY', { infer: true }),
          outbox,
          attachments,
        ),
    },
    {
      provide: ProcessUserMessageOutbox,
      inject: [
        USER_MESSAGE_OUTBOX_REPOSITORY,
        CONVERSATION_REPOSITORY,
        USER_MESSAGE_OBSERVER,
        CLOCK,
        ID_GENERATOR,
        ConfigService,
      ],
      useFactory: (
        outbox: UserMessageOutboxRepository,
        conversations: ConversationRepository,
        observer: UserMessageObserver,
        clock: Clock,
        ids: IdGenerator,
        config: ConfigService<Environment, true>,
      ) =>
        new ProcessUserMessageOutbox(
          outbox,
          conversations,
          observer,
          clock,
          ids,
          config.get('MEMORY_EVOLUTION_OUTBOX_LEASE_MS', { infer: true }),
          config.get('MEMORY_EVOLUTION_OUTBOX_MAX_ATTEMPTS', { infer: true }),
          config.get('MEMORY_EVOLUTION_OUTBOX_POLL_MS', { infer: true }),
          config.get('MEMORY_EVOLUTION_OUTBOX_COMPLETED_RETENTION_MS', { infer: true }),
          config.get('MEMORY_EVOLUTION_OUTBOX_DEAD_LETTER_RETENTION_MS', { infer: true }),
        ),
    },
    {
      provide: UserMessageOutboxWorker,
      inject: [ConfigService, ProcessUserMessageOutbox],
      useFactory: (config: ConfigService<Environment, true>, processor: ProcessUserMessageOutbox) =>
        new UserMessageOutboxWorker(
          config.get('MEMORY_EVOLUTION_DELIVERY', { infer: true }) === 'outbox',
          processor,
          config.get('MEMORY_EVOLUTION_OUTBOX_CONCURRENCY', { infer: true }),
          config.get('MEMORY_EVOLUTION_OUTBOX_POLL_MS', { infer: true }),
        ),
    },
    {
      provide: ListConversationsUseCase,
      inject: [CONVERSATION_REPOSITORY],
      useFactory: (repository: ConversationRepository) => new ListConversationsUseCase(repository),
    },
    {
      provide: ListMessagesUseCase,
      inject: [CONVERSATION_REPOSITORY],
      useFactory: (repository: ConversationRepository) => new ListMessagesUseCase(repository),
    },
    {
      provide: OWNED_USER_MESSAGE_READER,
      inject: [CONVERSATION_REPOSITORY],
      useFactory: (repository: ConversationRepository) =>
        new RepositoryOwnedUserMessageReader(repository),
    },
    {
      provide: OWNED_CONVERSATION_HISTORY_READER,
      inject: [CONVERSATION_REPOSITORY, ASSISTANT_RESPONSE_REPOSITORY],
      useFactory: (
        conversations: ConversationRepository,
        responses: AssistantResponseRepository,
      ): OwnedConversationHistoryReader =>
        new RepositoryOwnedConversationHistoryReader(conversations, responses),
    },
    {
      provide: OWNED_CONVERSATION_USAGE_READER,
      inject: [CONVERSATION_REPOSITORY, ASSISTANT_RESPONSE_REPOSITORY],
      useFactory: (
        conversations: ConversationRepository,
        responses: AssistantResponseRepository,
      ): OwnedConversationUsageReader =>
        new RepositoryOwnedConversationUsageReader(conversations, responses),
    },
    {
      provide: DeleteOwnedConversationUseCase,
      inject: [OWNED_CONVERSATION_DELETION_PORT, CLOCK],
      useFactory: (deletion: OwnedConversationDeletionPort, clock: Clock) =>
        new DeleteOwnedConversationUseCase(deletion, clock),
    },
    {
      provide: CreateAssistantResponseUseCase,
      inject: [
        CONVERSATION_REPOSITORY,
        ASSISTANT_RESPONSE_REPOSITORY,
        ID_GENERATOR,
        CLOCK,
        SABIO_RUNTIME_PROFILE,
      ],
      useFactory: (
        conversations: ConversationRepository,
        responses: AssistantResponseRepository,
        idGenerator: IdGenerator,
        clock: Clock,
        profile: SabioRuntimeProfile,
      ) =>
        new CreateAssistantResponseUseCase(conversations, responses, idGenerator, clock, {
          mode: profile.generator.mode,
          model: profile.generator.model,
          runtimeId:
            profile.id === 'sabio-organism-v1'
              ? 'organism-v1'
              : profile.id === 'sabio-canonical-library-v1'
                ? 'canonical-library-v1'
                : profile.id === 'sabio-restored-v1'
                  ? 'ostar-v1'
                  : 'local-deterministic-v1',
          contextPolicy: profile.context.candidateId,
        }),
    },
    {
      provide: GetAssistantResponseUseCase,
      inject: [ASSISTANT_RESPONSE_REPOSITORY, SAVED_RESPONSE_REPOSITORY],
      useFactory: (responses: AssistantResponseRepository, saved: SavedResponseRepository) =>
        new GetAssistantResponseUseCase(responses, undefined, saved),
    },
    {
      provide: SaveAssistantResponseUseCase,
      inject: [ASSISTANT_RESPONSE_REPOSITORY, SAVED_RESPONSE_REPOSITORY, CLOCK],
      useFactory: (
        responses: AssistantResponseRepository,
        saved: SavedResponseRepository,
        clock: Clock,
      ) => new SaveAssistantResponseUseCase(responses, saved, clock),
    },
    {
      provide: UnsaveAssistantResponseUseCase,
      inject: [ASSISTANT_RESPONSE_REPOSITORY, SAVED_RESPONSE_REPOSITORY],
      useFactory: (responses: AssistantResponseRepository, saved: SavedResponseRepository) =>
        new UnsaveAssistantResponseUseCase(responses, saved),
    },
    {
      provide: ListSavedResponsesUseCase,
      inject: [SAVED_RESPONSE_REPOSITORY],
      useFactory: (saved: SavedResponseRepository) => new ListSavedResponsesUseCase(saved),
    },
    {
      provide: CancelAssistantResponseUseCase,
      inject: [ASSISTANT_RESPONSE_REPOSITORY, CLOCK],
      useFactory: (responses: AssistantResponseRepository, clock: Clock) =>
        new CancelAssistantResponseUseCase(responses, clock),
    },
  ],
  exports: [
    CONVERSATION_REPOSITORY,
    ASSISTANT_RESPONSE_REPOSITORY,
    SAVED_RESPONSE_REPOSITORY,
    CLOCK,
    OWNED_USER_MESSAGE_READER,
    OWNED_CONVERSATION_HISTORY_READER,
    OWNED_CONVERSATION_USAGE_READER,
    GRIMORIO_SCOPE_RESOLVER,
    CONTINUITY_CHAPTER_STORE,
    IMAGE_ATTACHMENT_REPOSITORY,
    CreateAssistantResponseUseCase,
    CancelAssistantResponseUseCase,
    DeleteOwnedConversationUseCase,
    GetAssistantResponseUseCase,
    SaveAssistantResponseUseCase,
    UnsaveAssistantResponseUseCase,
  ],
})
export class ConversationsModule {}
