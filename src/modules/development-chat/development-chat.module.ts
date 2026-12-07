import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Environment } from '../../config/environment';

import { GrimorioModule } from '../grimorio/grimorio.module';
import {
  GRIMORIO_RETRIEVAL_PORT,
  type GrimorioRetrievalPort,
} from '../grimorio/application/ports/grimorio-retrieval.port';
import { IdentityModule } from '../identity/identity.module';
import { ConversationsModule } from '../conversations/conversations.module';
import { InferenceModule } from '../inference/inference.module';
import {
  OWNED_CONVERSATION_HISTORY_READER,
  type OwnedConversationHistoryReader,
} from '../conversations/application/owned-conversation-history-reader';
import {
  OWNED_CONVERSATION_USAGE_READER,
  type OwnedConversationUsageReader,
} from '../conversations/application/owned-conversation-usage-reader';
import {
  OWNED_USER_MESSAGE_READER,
  type OwnedUserMessageReader,
} from '../conversations/application/owned-user-message-reader';
import {
  IMAGE_ATTACHMENT_REPOSITORY,
  type ImageAttachmentRepository,
} from '../conversations/application/ports/image-attachment-repository';
import { DevelopmentChatController } from './api/development-chat.controller';
import { DevelopmentChatPageController } from './api/development-chat-page.controller';
import { DevelopmentChatGuard } from './api/development-chat.guard';
import { PreviewDevelopmentChatContextUseCase } from './application/preview-development-chat-context.use-case';
import { DevelopmentChatHistoryUseCase } from './application/development-chat-history.use-case';
import { DevelopmentChatUsageUseCase } from './application/development-chat-usage.use-case';
import {
  MODEL_REQUEST_PREPARER,
  type ModelRequestPreparer,
} from '../inference/application/model-request-preparer';
import {
  ACTIVE_CONVERSATION_MEMORY_READER,
  type ActiveConversationMemoryReader,
} from '../conversations/application/active-conversation-memory-reader.port';
import { AssistantInferenceModule } from '../assistant-inference/assistant-inference.module';
import { PrepareOstarAssistantResponseContextUseCase } from '../assistant-inference/application/prepare-ostar-assistant-response-context.use-case';
import { MemoryModule } from '../memory/memory.module';
import { GetAssistantResponseUseCase } from '../conversations/application/get-assistant-response.use-case';
import { GetMemoryUseCase } from '../memory/application/get-memory.use-case';
import { InspectDevelopmentChatResponseUseCase } from './application/inspect-development-chat-response.use-case';
import { GetOwnedActiveMemoryCandidate } from '../memory/evolution/application/get-owned-active-memory-candidate';
import {
  GRIMORIO_SCOPE_RESOLVER,
  type GrimorioScopeResolverPort,
} from '../conversations/application/grimorio-scope-resolver.port';
import {
  CONTINUITY_CHAPTER_STORE,
  type ContinuityChapterStorePort,
} from '../conversations/application/continuity-chapter-store.port';
import {
  ORGANIC_LINEAGE_STORE,
  type OrganicLineageStorePort,
} from '../inference/application/lineage/organic-lineage-laboratory.store';
import { GetOrganicLineageLaboratoryUseCase } from './application/get-organic-lineage-laboratory.use-case';
import { DEVELOPMENT_CHAT_DEFAULT_MODEL } from './application/development-chat-defaults';

@Module({
  imports: [
    IdentityModule,
    GrimorioModule,
    ConversationsModule,
    InferenceModule,
    AssistantInferenceModule,
    MemoryModule,
  ],
  controllers: [DevelopmentChatController, DevelopmentChatPageController],
  providers: [
    DevelopmentChatGuard,
    {
      provide: GetOrganicLineageLaboratoryUseCase,
      inject: [GRIMORIO_SCOPE_RESOLVER, ORGANIC_LINEAGE_STORE],
      useFactory: (scopes: GrimorioScopeResolverPort, store: OrganicLineageStorePort) =>
        new GetOrganicLineageLaboratoryUseCase(scopes, store),
    },
    {
      provide: DevelopmentChatHistoryUseCase,
      inject: [OWNED_CONVERSATION_HISTORY_READER],
      useFactory: (history: OwnedConversationHistoryReader) =>
        new DevelopmentChatHistoryUseCase(history),
    },
    {
      provide: DevelopmentChatUsageUseCase,
      inject: [OWNED_CONVERSATION_USAGE_READER],
      useFactory: (usageReader: OwnedConversationUsageReader) =>
        new DevelopmentChatUsageUseCase(usageReader, DEVELOPMENT_CHAT_DEFAULT_MODEL),
    },
    {
      provide: InspectDevelopmentChatResponseUseCase,
      inject: [
        GetAssistantResponseUseCase,
        GetMemoryUseCase,
        GetOwnedActiveMemoryCandidate,
        GRIMORIO_SCOPE_RESOLVER,
        CONTINUITY_CHAPTER_STORE,
      ],
      useFactory: (
        responses: GetAssistantResponseUseCase,
        memories: GetMemoryUseCase,
        evolutionMemory: GetOwnedActiveMemoryCandidate,
        scopes: GrimorioScopeResolverPort,
        continuityChapters: ContinuityChapterStorePort,
      ) =>
        new InspectDevelopmentChatResponseUseCase(
          responses,
          memories,
          evolutionMemory,
          scopes,
          continuityChapters,
        ),
    },
    {
      provide: PreviewDevelopmentChatContextUseCase,
      inject: [
        GRIMORIO_RETRIEVAL_PORT,
        OWNED_CONVERSATION_HISTORY_READER,
        ConfigService,
        MODEL_REQUEST_PREPARER,
        ACTIVE_CONVERSATION_MEMORY_READER,
        PrepareOstarAssistantResponseContextUseCase,
        OWNED_USER_MESSAGE_READER,
        IMAGE_ATTACHMENT_REPOSITORY,
      ],
      useFactory: (
        grimorio: GrimorioRetrievalPort,
        history: OwnedConversationHistoryReader,
        config: ConfigService<Environment, true>,
        requestPreparer: ModelRequestPreparer,
        memories: ActiveConversationMemoryReader,
        ostarContext: PrepareOstarAssistantResponseContextUseCase,
        messages: OwnedUserMessageReader,
        attachments: ImageAttachmentRepository,
      ) =>
        new PreviewDevelopmentChatContextUseCase(
          grimorio,
          history,
          DEVELOPMENT_CHAT_DEFAULT_MODEL,
          config.get('OPENAI_MAX_OUTPUT_TOKENS', { infer: true }),
          requestPreparer,
          memories,
          ostarContext,
          messages,
          attachments,
        ),
    },
  ],
})
export class DevelopmentChatModule {}
