import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';

import {
  OWNED_USER_MESSAGE_READER,
  type OwnedUserMessageReader,
} from '../conversations/application/owned-user-message-reader';
import { ConversationsModule } from '../conversations/conversations.module';
import { ConfirmMemoryUseCase } from './application/confirm-memory.use-case';
import {
  ApplyMemoryContextEventUseCase,
  MEMORY_CONTEXT_EVENT_APPLIER,
  type MemoryContextEventApplier,
} from './application/apply-memory-context-event.use-case';
import { CorrectMemoryUseCase } from './application/correct-memory.use-case';
import { CreateMemoryProposalUseCase } from './application/create-memory-proposal.use-case';
import { DeleteMemoryUseCase } from './application/delete-memory.use-case';
import { ExportMemoriesUseCase } from './application/export-memories.use-case';
import { GetMemoryUseCase } from './application/get-memory.use-case';
import { ListMemoriesUseCase } from './application/list-memories.use-case';
import { MEMORY_CLOCK, type MemoryClock } from './application/ports/clock';
import { MEMORY_ID_GENERATOR, type MemoryIdGenerator } from './application/ports/id-generator';
import { MEMORY_REPOSITORY, type MemoryRepository } from './application/ports/memory-repository';
import {
  MEMORY_CONTEXT_QUERY_PORT,
  type MemoryContextQueryPort,
} from './application/memory-context-query.port';
import { RepositoryMemoryContextQuery } from './application/repository-memory-context-query';
import { CompositeMemoryContextQuery } from './application/composite-memory-context-query';
import {
  MEMORY_SOURCE_READER,
  type MemorySourceReader,
} from './application/ports/memory-source-reader';
import { ConversationMemorySourceReader } from './infrastructure/conversations/conversation-memory-source.reader';
import { MemoryDocument, MemorySchema } from './infrastructure/persistence/memory.schema';
import { MongooseMemoryRepository } from './infrastructure/persistence/mongoose-memory.repository';
import { RandomMemoryIdGenerator } from './infrastructure/system/random-memory-id-generator';
import { SystemMemoryClock } from './infrastructure/system/system-memory-clock';
import type { Environment } from '../../config/environment';
import {
  intersectSabioMemoryScopeHashes,
  resolveEffectiveSabioMemoryRuntime,
  type EffectiveSabioMemoryRuntime,
} from '../../config/sabio-memory-runtime';
import {
  USER_MESSAGE_OBSERVER,
  type UserMessageObserver,
} from '../conversations/application/ports/user-message-observer';
import {
  OWNED_CONVERSATION_HISTORY_READER,
  type OwnedConversationHistoryReader,
} from '../conversations/application/owned-conversation-history-reader';
import {
  GRIMORIO_SCOPE_RESOLVER,
  type GrimorioScopeResolverPort,
} from '../conversations/application/grimorio-scope-resolver.port';
import {
  ACTIVE_CONVERSATION_MEMORY_READER,
  type ActiveConversationMemoryReader,
} from '../conversations/application/active-conversation-memory-reader.port';
import { RepositoryActiveConversationMemoryReader } from './evolution/application/active-conversation-memory-reader';
import { ActivateConversationMemoryCandidate } from './evolution/application/activate-conversation-memory-candidate';
import { ListConversationMemoryCandidates } from './evolution/application/list-conversation-memory-candidates';
import { GetOwnedActiveMemoryCandidate } from './evolution/application/get-owned-active-memory-candidate';
import { DeterministicRelatedMemorySelector } from './evolution/application/deterministic-related-memory-selector';
import {
  MEMORY_CURATOR,
  type MemoryCuratorPort,
} from './evolution/application/memory-curator.port';
import {
  MEMORY_EVOLUTION_REPOSITORY,
  type MemoryEvolutionRepository,
} from './evolution/application/memory-evolution-repository.port';
import { ObserveUserMessage } from './evolution/application/observe-user-message';
import {
  RELATED_MEMORY_SELECTOR,
  type RelatedMemorySelectorPort,
} from './evolution/application/related-memory-selector.port';
import {
  MemoryEvolutionCandidateDocument,
  MemoryEvolutionCandidateSchema,
} from './evolution/infrastructure/persistence/memory-evolution-candidate.schema';
import { MongooseMemoryEvolutionRepository } from './evolution/infrastructure/persistence/mongoose-memory-evolution.repository';
import {
  MEMORY_EVOLUTION_PLAN_EXECUTOR,
  type MemoryEvolutionPlanExecutorPort,
} from './evolution/application/memory-evolution-plan-executor.port';
import {
  DenyMemoryEvolutionWriteEligibility,
  HashedScopeMemoryEvolutionWriteEligibility,
  MEMORY_EVOLUTION_WRITE_ELIGIBILITY,
  type MemoryEvolutionWriteEligibilityPort,
} from './evolution/application/memory-evolution-write-eligibility.port';
import { NoopMemoryEvolutionPlanExecutor } from './evolution/application/noop-memory-evolution-plan-executor';
import {
  HashedScopeMemoryEvolutionObservationEligibility,
  MEMORY_EVOLUTION_OBSERVATION_ELIGIBILITY,
  type MemoryEvolutionObservationEligibilityPort,
} from './evolution/application/memory-evolution-observation-eligibility.port';
import {
  MEMORY_EVOLUTION_DIAGNOSTIC,
  type MemoryEvolutionDiagnosticPort,
} from './evolution/application/memory-evolution-diagnostic.port';
import { selectMemoryCurator } from './evolution/infrastructure/select-memory-curator';
import { SafeMemoryEvolutionDiagnosticLogger } from './evolution/infrastructure/safe-memory-evolution-diagnostic-logger';
import {
  MEMORY_PILOT_BUDGET,
  type MemoryPilotBudgetPort,
} from './evolution/application/memory-pilot-budget.port';
import {
  MEMORY_CURATOR_CIRCUIT_BREAKER,
  type MemoryCuratorCircuitBreakerPort,
} from './evolution/application/memory-curator-circuit-breaker.port';
import {
  MemoryPilotBudgetDocument,
  MemoryPilotBudgetSchema,
  MemoryPilotBudgetReservationDocument,
  MemoryPilotBudgetReservationSchema,
} from './evolution/infrastructure/persistence/memory-pilot-budget.schema';
import {
  MemoryCuratorCircuitDocument,
  MemoryCuratorCircuitSchema,
  MemoryCuratorCircuitPermitDocument,
  MemoryCuratorCircuitPermitSchema,
} from './evolution/infrastructure/persistence/memory-curator-circuit.schema';
import { MongooseMemoryPilotBudgetRepository } from './evolution/infrastructure/persistence/mongoose-memory-pilot-budget.repository';
import { MongooseMemoryCuratorCircuitRepository } from './evolution/infrastructure/persistence/mongoose-memory-curator-circuit.repository';
import {
  LIVING_MEMORY_ASSESSOR,
  type LivingMemoryAssessorPort,
} from './evolution/application/living-memory-assessor.port';
import { selectLivingMemoryAssessor } from './evolution/infrastructure/select-living-memory-assessor';
import { ObserveLivingMemory } from './evolution/application/observe-living-memory';
import {
  LIVING_MEMORY_DIAGNOSTIC,
  type LivingMemoryDiagnosticPort,
} from './evolution/application/living-memory-diagnostic.port';
import { SafeLivingMemoryDiagnosticLogger } from './evolution/infrastructure/safe-living-memory-diagnostic-logger';
import { RepositoryLivingMemoryCandidateWriter } from './evolution/application/living-memory-candidate-writer';

@Global()
@Module({
  imports: [
    ConversationsModule,
    MongooseModule.forFeature([
      { name: MemoryDocument.name, schema: MemorySchema },
      { name: MemoryEvolutionCandidateDocument.name, schema: MemoryEvolutionCandidateSchema },
      { name: MemoryPilotBudgetDocument.name, schema: MemoryPilotBudgetSchema },
      {
        name: MemoryPilotBudgetReservationDocument.name,
        schema: MemoryPilotBudgetReservationSchema,
      },
      { name: MemoryCuratorCircuitDocument.name, schema: MemoryCuratorCircuitSchema },
      { name: MemoryCuratorCircuitPermitDocument.name, schema: MemoryCuratorCircuitPermitSchema },
    ]),
  ],
  providers: [
    { provide: MEMORY_REPOSITORY, useClass: MongooseMemoryRepository },
    {
      provide: MEMORY_CONTEXT_QUERY_PORT,
      inject: [MEMORY_REPOSITORY, GRIMORIO_SCOPE_RESOLVER, MEMORY_EVOLUTION_REPOSITORY],
      useFactory: (
        repository: MemoryRepository,
        scopes: GrimorioScopeResolverPort,
        evolution: MemoryEvolutionRepository,
      ): MemoryContextQueryPort =>
        new CompositeMemoryContextQuery(
          new RepositoryMemoryContextQuery(repository),
          scopes,
          evolution,
        ),
    },
    { provide: MEMORY_ID_GENERATOR, useClass: RandomMemoryIdGenerator },
    { provide: MEMORY_CLOCK, useClass: SystemMemoryClock },
    {
      provide: MEMORY_CURATOR,
      inject: [ConfigService],
      useFactory: (config: ConfigService<Environment, true>): MemoryCuratorPort => {
        return selectMemoryCurator({
          selection: 'disabled',
          nodeEnvironment: config.get('NODE_ENV', { infer: true }),
          mode: 'off',
          apiKey: config.get('OPENAI_API_KEY', { infer: true }),
          timeoutMs: config.get('OPENAI_TIMEOUT_MS', { infer: true }),
          syntheticTest: config.get('NODE_ENV', { infer: true }) === 'test',
        });
      },
    },
    {
      provide: LIVING_MEMORY_ASSESSOR,
      inject: [ConfigService],
      useFactory: (config: ConfigService<Environment, true>): LivingMemoryAssessorPort => {
        const runtime = memoryRuntime(config);
        return selectLivingMemoryAssessor({
          selection: runtime.curator,
          nodeEnvironment: config.get('NODE_ENV', { infer: true }),
          mode: runtime.mode,
          apiKey: config.get('OPENAI_API_KEY', { infer: true }),
          timeoutMs: config.get('OPENAI_TIMEOUT_MS', { infer: true }),
        });
      },
    },
    { provide: MEMORY_EVOLUTION_REPOSITORY, useClass: MongooseMemoryEvolutionRepository },
    { provide: MEMORY_PILOT_BUDGET, useClass: MongooseMemoryPilotBudgetRepository },
    { provide: MEMORY_CURATOR_CIRCUIT_BREAKER, useClass: MongooseMemoryCuratorCircuitRepository },
    {
      provide: MEMORY_EVOLUTION_WRITE_ELIGIBILITY,
      inject: [ConfigService],
      useFactory: (
        config: ConfigService<Environment, true>,
      ): MemoryEvolutionWriteEligibilityPort =>
        memoryRuntime(config).mode === 'candidate_write'
          ? new HashedScopeMemoryEvolutionWriteEligibility(memoryScopeHashes(config))
          : new DenyMemoryEvolutionWriteEligibility(),
    },
    {
      provide: MEMORY_EVOLUTION_OBSERVATION_ELIGIBILITY,
      inject: [ConfigService],
      useFactory: (
        config: ConfigService<Environment, true>,
      ): MemoryEvolutionObservationEligibilityPort =>
        new HashedScopeMemoryEvolutionObservationEligibility(
          memoryRuntime(config).mode === 'candidate_write' ? memoryScopeHashes(config) : [],
        ),
    },
    { provide: MEMORY_EVOLUTION_DIAGNOSTIC, useClass: SafeMemoryEvolutionDiagnosticLogger },
    { provide: LIVING_MEMORY_DIAGNOSTIC, useClass: SafeLivingMemoryDiagnosticLogger },
    {
      provide: MEMORY_EVOLUTION_PLAN_EXECUTOR,
      useFactory: (): MemoryEvolutionPlanExecutorPort => new NoopMemoryEvolutionPlanExecutor(),
    },
    {
      provide: RELATED_MEMORY_SELECTOR,
      inject: [MEMORY_EVOLUTION_REPOSITORY],
      useFactory: (repository: MemoryEvolutionRepository) =>
        new DeterministicRelatedMemorySelector(repository),
    },
    {
      provide: ACTIVE_CONVERSATION_MEMORY_READER,
      inject: [GRIMORIO_SCOPE_RESOLVER, MEMORY_EVOLUTION_REPOSITORY, RELATED_MEMORY_SELECTOR],
      useFactory: (
        scopes: GrimorioScopeResolverPort,
        repository: MemoryEvolutionRepository,
        relatedSelector: RelatedMemorySelectorPort,
      ): ActiveConversationMemoryReader =>
        new RepositoryActiveConversationMemoryReader(scopes, repository, relatedSelector),
    },
    {
      provide: ListConversationMemoryCandidates,
      inject: [GRIMORIO_SCOPE_RESOLVER, MEMORY_EVOLUTION_REPOSITORY],
      useFactory: (scopes: GrimorioScopeResolverPort, repository: MemoryEvolutionRepository) =>
        new ListConversationMemoryCandidates(scopes, repository),
    },
    {
      provide: GetOwnedActiveMemoryCandidate,
      inject: [GRIMORIO_SCOPE_RESOLVER, MEMORY_EVOLUTION_REPOSITORY],
      useFactory: (scopes: GrimorioScopeResolverPort, repository: MemoryEvolutionRepository) =>
        new GetOwnedActiveMemoryCandidate(scopes, repository),
    },
    {
      provide: ActivateConversationMemoryCandidate,
      inject: [GRIMORIO_SCOPE_RESOLVER, MEMORY_EVOLUTION_REPOSITORY],
      useFactory: (scopes: GrimorioScopeResolverPort, repository: MemoryEvolutionRepository) =>
        new ActivateConversationMemoryCandidate(scopes, repository),
    },
    {
      provide: USER_MESSAGE_OBSERVER,
      inject: [
        ConfigService,
        MEMORY_CURATOR,
        RELATED_MEMORY_SELECTOR,
        GRIMORIO_SCOPE_RESOLVER,
        MEMORY_EVOLUTION_PLAN_EXECUTOR,
        MEMORY_EVOLUTION_OBSERVATION_ELIGIBILITY,
        MEMORY_EVOLUTION_DIAGNOSTIC,
        MEMORY_PILOT_BUDGET,
        MEMORY_CURATOR_CIRCUIT_BREAKER,
        LIVING_MEMORY_ASSESSOR,
        OWNED_CONVERSATION_HISTORY_READER,
        LIVING_MEMORY_DIAGNOSTIC,
        MEMORY_EVOLUTION_REPOSITORY,
        MEMORY_EVOLUTION_WRITE_ELIGIBILITY,
      ],
      useFactory: (
        config: ConfigService<Environment, true>,
        curator: MemoryCuratorPort,
        selector: RelatedMemorySelectorPort,
        scopes: GrimorioScopeResolverPort,
        executor: MemoryEvolutionPlanExecutorPort,
        observationEligibility: MemoryEvolutionObservationEligibilityPort,
        diagnostics: MemoryEvolutionDiagnosticPort,
        budget: MemoryPilotBudgetPort,
        circuitBreaker: MemoryCuratorCircuitBreakerPort,
        livingAssessor: LivingMemoryAssessorPort,
        history: OwnedConversationHistoryReader,
        livingDiagnostics: LivingMemoryDiagnosticPort,
        repository: MemoryEvolutionRepository,
        writeEligibility: MemoryEvolutionWriteEligibilityPort,
      ): UserMessageObserver => {
        const runtime = memoryRuntime(config);
        if (runtime.curator === 'openai' && runtime.mode === 'candidate_write') {
          return new ObserveLivingMemory(
            runtime.mode,
            livingAssessor,
            history,
            scopes,
            observationEligibility,
            livingDiagnostics,
            undefined,
            new RepositoryLivingMemoryCandidateWriter(repository, writeEligibility),
            budget,
            runtime.dailyBudget,
            circuitBreaker,
            runtime.circuitBreaker,
          );
        }
        return new ObserveUserMessage(
          'off',
          curator,
          selector,
          scopes,
          executor,
          observationEligibility,
          diagnostics,
          undefined,
        );
      },
    },
    {
      provide: MEMORY_SOURCE_READER,
      inject: [OWNED_USER_MESSAGE_READER],
      useFactory: (messages: OwnedUserMessageReader) =>
        new ConversationMemorySourceReader(messages),
    },
    {
      provide: CreateMemoryProposalUseCase,
      inject: [MEMORY_REPOSITORY, MEMORY_SOURCE_READER, MEMORY_ID_GENERATOR, MEMORY_CLOCK],
      useFactory: (
        repository: MemoryRepository,
        sources: MemorySourceReader,
        idGenerator: MemoryIdGenerator,
        clock: MemoryClock,
      ) => new CreateMemoryProposalUseCase(repository, sources, idGenerator, clock),
    },
    {
      provide: GetMemoryUseCase,
      inject: [MEMORY_REPOSITORY],
      useFactory: (repository: MemoryRepository) => new GetMemoryUseCase(repository),
    },
    {
      provide: ListMemoriesUseCase,
      inject: [MEMORY_REPOSITORY],
      useFactory: (repository: MemoryRepository) => new ListMemoriesUseCase(repository),
    },
    {
      provide: ConfirmMemoryUseCase,
      inject: [MEMORY_REPOSITORY, MEMORY_CLOCK],
      useFactory: (repository: MemoryRepository, clock: MemoryClock) =>
        new ConfirmMemoryUseCase(repository, clock),
    },
    {
      provide: CorrectMemoryUseCase,
      inject: [MEMORY_REPOSITORY, MEMORY_CLOCK],
      useFactory: (repository: MemoryRepository, clock: MemoryClock) =>
        new CorrectMemoryUseCase(repository, clock),
    },
    {
      provide: DeleteMemoryUseCase,
      inject: [MEMORY_REPOSITORY, MEMORY_CLOCK],
      useFactory: (repository: MemoryRepository, clock: MemoryClock) =>
        new DeleteMemoryUseCase(repository, clock),
    },
    {
      provide: ExportMemoriesUseCase,
      inject: [MEMORY_REPOSITORY, MEMORY_CLOCK],
      useFactory: (repository: MemoryRepository, clock: MemoryClock) =>
        new ExportMemoriesUseCase(repository, clock),
    },
    {
      provide: MEMORY_CONTEXT_EVENT_APPLIER,
      inject: [
        CreateMemoryProposalUseCase,
        ConfirmMemoryUseCase,
        CorrectMemoryUseCase,
        DeleteMemoryUseCase,
      ],
      useFactory: (
        createProposal: CreateMemoryProposalUseCase,
        confirmMemory: ConfirmMemoryUseCase,
        correctMemory: CorrectMemoryUseCase,
        deleteMemory: DeleteMemoryUseCase,
      ): MemoryContextEventApplier =>
        new ApplyMemoryContextEventUseCase(
          createProposal,
          confirmMemory,
          correctMemory,
          deleteMemory,
        ),
    },
  ],
  exports: [
    USER_MESSAGE_OBSERVER,
    ACTIVE_CONVERSATION_MEMORY_READER,
    MEMORY_CONTEXT_QUERY_PORT,
    MEMORY_CONTEXT_EVENT_APPLIER,
    ListConversationMemoryCandidates,
    GetOwnedActiveMemoryCandidate,
    ActivateConversationMemoryCandidate,
    GetMemoryUseCase,
  ],
})
export class MemoryModule {}

function memoryRuntime(config: ConfigService<Environment, true>): EffectiveSabioMemoryRuntime {
  return resolveEffectiveSabioMemoryRuntime(
    config.get('SABIO_RUNTIME_PROFILE', { infer: true }),
    config.get('NODE_ENV', { infer: true }),
    memoryScopeHashes(config).length,
  );
}

function memoryScopeHashes(config: ConfigService<Environment, true>): readonly string[] {
  return intersectSabioMemoryScopeHashes(
    config.get('MEMORY_EVOLUTION_OBSERVATION_SCOPE_HASHES', { infer: true }),
    config.get('MEMORY_EVOLUTION_WRITE_SCOPE_HASHES', { infer: true }),
  );
}
