import { Module } from '@nestjs/common';

import {
  APPROVED_GRIMORIO_CONTEXT_PORT,
  type ApprovedGrimorioContextPort,
} from '../grimorio/application/ports/approved-grimorio-context.port';
import {
  GRIMORIO_RETRIEVAL_PORT,
  type GrimorioRetrievalPort,
} from '../grimorio/application/ports/grimorio-retrieval.port';
import { GrimorioModule } from '../grimorio/grimorio.module';
import {
  LANGUAGE_MODEL_PORT,
  type LanguageModelPort,
} from '../inference/application/language-model.port';
import {
  MODEL_REQUEST_PREPARER,
  type ModelRequestPreparer,
} from '../inference/application/model-request-preparer';
import {
  CANONICAL_LIBRARY_CONTEXT_SELECTOR,
  OSTAR_ORDINARY_CONTEXT_SELECTOR,
} from '../inference/application/ostar/context-selector.port';
import type { OstarOrdinaryContextSelector } from '../inference/application/ostar/ostar-context-contracts';
import {
  CONTINUITY_CHAPTER_GENERATOR,
  type ContinuityChapterGeneratorPort,
} from '../inference/application/continuity-chapter-generator.port';
import { InferenceModule } from '../inference/inference.module';
import { IdentityModule } from '../identity/identity.module';
import {
  MEMORY_CONTEXT_QUERY_PORT,
  type MemoryContextQueryPort,
} from '../memory/application/memory-context-query.port';
import { MemoryModule } from '../memory/memory.module';
import { AssistantResponsesController } from '../conversations/api/assistant-responses.controller';
import {
  ACTIVE_CONVERSATION_MEMORY_READER,
  type ActiveConversationMemoryReader,
} from '../conversations/application/active-conversation-memory-reader.port';
import {
  OWNED_CONVERSATION_HISTORY_READER,
  type OwnedConversationHistoryReader,
} from '../conversations/application/owned-conversation-history-reader';
import {
  ASSISTANT_RESPONSE_REPOSITORY,
  type AssistantResponseRepository,
} from '../conversations/application/ports/assistant-response-repository';
import { CLOCK, type Clock } from '../conversations/application/ports/clock';
import {
  CONVERSATION_REPOSITORY,
  type ConversationRepository,
} from '../conversations/application/ports/conversation-repository';
import {
  GRIMORIO_SCOPE_RESOLVER,
  type GrimorioScopeResolverPort,
} from '../conversations/application/grimorio-scope-resolver.port';
import {
  CONTINUITY_CHAPTER_STORE,
  type ContinuityChapterStorePort,
} from '../conversations/application/continuity-chapter-store.port';
import { StreamAssistantResponseUseCase } from '../conversations/application/stream-assistant-response.use-case';
import { GetAssistantResponseUseCase } from '../conversations/application/get-assistant-response.use-case';
import {
  SAVED_RESPONSE_REPOSITORY,
  type SavedResponseRepository,
} from '../conversations/application/ports/saved-response-repository';
import { ConversationsModule } from '../conversations/conversations.module';
import {
  IMAGE_ATTACHMENT_REPOSITORY,
  type ImageAttachmentRepository,
} from '../conversations/application/ports/image-attachment-repository';
import {
  MEMORY_CONTEXT_EVENT_APPLIER,
  type MemoryContextEventApplier,
} from '../memory/application/apply-memory-context-event.use-case';
import { PrepareAssistantContextUseCase } from './application/prepare-assistant-context.use-case';
import { PreviewAssistantContextUseCase } from './application/preview-assistant-context.use-case';
import { PrepareAssistantRuntimeContextUseCase } from './application/prepare-assistant-runtime-context.use-case';
import { PrepareOstarAssistantResponseContextUseCase } from './application/prepare-ostar-assistant-response-context.use-case';
import { RecoverAssistantResponseContextEventsUseCase } from './application/recover-assistant-response-context-events.use-case';
import { RefreshCompletedAssistantResponseContinuity } from './application/refresh-completed-assistant-response-continuity';
import { CreateContinuityChapterUseCase } from './application/create-continuity-chapter.use-case';
import { PrepareContinuityPortraitUseCase } from './application/prepare-continuity-portrait.use-case';
import {
  ORGANIC_LINEAGE_STORE,
  type OrganicLineageStorePort,
} from '../inference/application/lineage/organic-lineage-laboratory.store';
import {
  ORGANIC_LINEAGE_OBSERVER,
  type OrganicLineageObserverPort,
} from '../inference/application/lineage/organic-lineage-observer.port';
import { ObserveCompletedOrganicLineageUseCase } from './application/observe-completed-organic-lineage.use-case';
import {
  SABIO_RUNTIME_PROFILE,
  type SabioRuntimeProfile,
} from '../inference/application/sabio-runtime-profile';
import {
  NoopAssistantResponseContinuityRefresher,
  type AssistantResponseContinuityRefresher,
} from '../conversations/application/assistant-response-continuity-refresher.port';
import {
  NoopAssistantResponseCompletionObserver,
  type AssistantResponseCompletionObserver,
} from '../conversations/application/assistant-response-completion-observer.port';
import {
  CANONICAL_SABIO_LIBRARY,
  type CanonicalSabioLibraryPort,
} from '../grimorio/application/ports/canonical-sabio-library.port';

@Module({
  imports: [IdentityModule, ConversationsModule, InferenceModule, GrimorioModule, MemoryModule],
  controllers: [AssistantResponsesController],
  providers: [
    {
      provide: PrepareAssistantContextUseCase,
      inject: [
        OWNED_CONVERSATION_HISTORY_READER,
        MEMORY_CONTEXT_QUERY_PORT,
        APPROVED_GRIMORIO_CONTEXT_PORT,
        OSTAR_ORDINARY_CONTEXT_SELECTOR,
      ],
      useFactory: (
        history: OwnedConversationHistoryReader,
        memories: MemoryContextQueryPort,
        documents: ApprovedGrimorioContextPort,
        selector: OstarOrdinaryContextSelector,
      ) => new PrepareAssistantContextUseCase(history, memories, documents, selector),
    },
    {
      provide: PrepareOstarAssistantResponseContextUseCase,
      inject: [
        CONVERSATION_REPOSITORY,
        PrepareAssistantContextUseCase,
        MEMORY_CONTEXT_QUERY_PORT,
        GRIMORIO_SCOPE_RESOLVER,
        PrepareContinuityPortraitUseCase,
        ORGANIC_LINEAGE_STORE,
        CANONICAL_SABIO_LIBRARY,
        CANONICAL_LIBRARY_CONTEXT_SELECTOR,
        SABIO_RUNTIME_PROFILE,
      ],
      useFactory: (
        conversations: ConversationRepository,
        prepare: PrepareAssistantContextUseCase,
        memories: MemoryContextQueryPort,
        scopes: GrimorioScopeResolverPort,
        continuityPortraits: PrepareContinuityPortraitUseCase,
        organicLineage: OrganicLineageStorePort,
        canonicalLibrary: CanonicalSabioLibraryPort,
        canonicalSelector: OstarOrdinaryContextSelector,
        profile: SabioRuntimeProfile,
      ) =>
        new PrepareOstarAssistantResponseContextUseCase(
          conversations,
          prepare,
          memories,
          scopes,
          continuityPortraits,
          organicLineage,
          canonicalLibrary,
          canonicalSelector,
          profile.extensions,
          profile.context.nativeHistoryLimit,
        ),
    },
    {
      provide: PrepareContinuityPortraitUseCase,
      inject: [CONTINUITY_CHAPTER_STORE],
      useFactory: (chapters: ContinuityChapterStorePort) =>
        new PrepareContinuityPortraitUseCase(chapters),
    },
    {
      provide: CreateContinuityChapterUseCase,
      inject: [
        GRIMORIO_SCOPE_RESOLVER,
        OWNED_CONVERSATION_HISTORY_READER,
        CONTINUITY_CHAPTER_STORE,
        CONTINUITY_CHAPTER_GENERATOR,
        CLOCK,
      ],
      useFactory: (
        scopes: GrimorioScopeResolverPort,
        history: OwnedConversationHistoryReader,
        chapters: ContinuityChapterStorePort,
        generator: ContinuityChapterGeneratorPort,
        clock: Clock,
      ) => new CreateContinuityChapterUseCase(scopes, history, chapters, generator, clock),
    },
    {
      provide: RefreshCompletedAssistantResponseContinuity,
      inject: [CreateContinuityChapterUseCase, SABIO_RUNTIME_PROFILE],
      useFactory: (
        create: CreateContinuityChapterUseCase,
        profile: SabioRuntimeProfile,
      ): AssistantResponseContinuityRefresher =>
        profile.extensions.continuity === 'enabled'
          ? new RefreshCompletedAssistantResponseContinuity(create)
          : new NoopAssistantResponseContinuityRefresher(),
    },
    {
      provide: ObserveCompletedOrganicLineageUseCase,
      inject: [
        GRIMORIO_SCOPE_RESOLVER,
        OWNED_CONVERSATION_HISTORY_READER,
        ORGANIC_LINEAGE_OBSERVER,
        ORGANIC_LINEAGE_STORE,
        SABIO_RUNTIME_PROFILE,
      ],
      useFactory: (
        scopes: GrimorioScopeResolverPort,
        history: OwnedConversationHistoryReader,
        observer: OrganicLineageObserverPort,
        store: OrganicLineageStorePort,
        profile: SabioRuntimeProfile,
      ): AssistantResponseCompletionObserver =>
        profile.extensions.lineage === 'enabled'
          ? new ObserveCompletedOrganicLineageUseCase(scopes, history, observer, store)
          : new NoopAssistantResponseCompletionObserver(),
    },
    {
      provide: RecoverAssistantResponseContextEventsUseCase,
      inject: [ASSISTANT_RESPONSE_REPOSITORY, MEMORY_CONTEXT_EVENT_APPLIER, CLOCK],
      useFactory: (
        responses: AssistantResponseRepository,
        memories: MemoryContextEventApplier,
        clock: Clock,
      ) => new RecoverAssistantResponseContextEventsUseCase(responses, memories, clock),
    },
    {
      provide: GetAssistantResponseUseCase,
      inject: [
        ASSISTANT_RESPONSE_REPOSITORY,
        RecoverAssistantResponseContextEventsUseCase,
        SAVED_RESPONSE_REPOSITORY,
      ],
      useFactory: (
        responses: AssistantResponseRepository,
        recovery: RecoverAssistantResponseContextEventsUseCase,
        saved: SavedResponseRepository,
      ) => new GetAssistantResponseUseCase(responses, recovery, saved),
    },
    {
      provide: StreamAssistantResponseUseCase,
      inject: [
        CONVERSATION_REPOSITORY,
        ASSISTANT_RESPONSE_REPOSITORY,
        LANGUAGE_MODEL_PORT,
        GRIMORIO_RETRIEVAL_PORT,
        CLOCK,
        OWNED_CONVERSATION_HISTORY_READER,
        MODEL_REQUEST_PREPARER,
        ACTIVE_CONVERSATION_MEMORY_READER,
        PrepareOstarAssistantResponseContextUseCase,
        RecoverAssistantResponseContextEventsUseCase,
        RefreshCompletedAssistantResponseContinuity,
        IMAGE_ATTACHMENT_REPOSITORY,
        ObserveCompletedOrganicLineageUseCase,
      ],
      useFactory: (
        conversations: ConversationRepository,
        responses: AssistantResponseRepository,
        languageModel: LanguageModelPort,
        grimorio: GrimorioRetrievalPort,
        clock: Clock,
        history: OwnedConversationHistoryReader,
        requestPreparer: ModelRequestPreparer,
        memories: ActiveConversationMemoryReader,
        ostarContext: PrepareOstarAssistantResponseContextUseCase,
        recovery: RecoverAssistantResponseContextEventsUseCase,
        continuity: AssistantResponseContinuityRefresher,
        attachments: ImageAttachmentRepository,
        organicLineage: AssistantResponseCompletionObserver,
      ) =>
        new StreamAssistantResponseUseCase(
          conversations,
          responses,
          languageModel,
          grimorio,
          clock,
          history,
          requestPreparer,
          memories,
          ostarContext,
          recovery,
          continuity,
          attachments,
          organicLineage,
        ),
    },
    {
      provide: PreviewAssistantContextUseCase,
      inject: [PrepareAssistantContextUseCase],
      useFactory: (prepare: PrepareAssistantContextUseCase) =>
        new PreviewAssistantContextUseCase(prepare),
    },
    {
      provide: PrepareAssistantRuntimeContextUseCase,
      inject: [PrepareAssistantContextUseCase],
      useFactory: (prepare: PrepareAssistantContextUseCase) =>
        new PrepareAssistantRuntimeContextUseCase(prepare),
    },
  ],
  exports: [
    PrepareAssistantContextUseCase,
    PreviewAssistantContextUseCase,
    PrepareAssistantRuntimeContextUseCase,
    PrepareOstarAssistantResponseContextUseCase,
    StreamAssistantResponseUseCase,
    ObserveCompletedOrganicLineageUseCase,
  ],
})
export class AssistantInferenceModule {}
