import { getConnectionToken, getModelToken } from '@nestjs/mongoose';
import type { ClientSession, Connection, Model } from 'mongoose';
import { CreateConversationUseCase } from '../../src/modules/conversations/application/create-conversation.use-case';
import { RepositoryMemoryEvolutionPlanExecutor } from '../../src/modules/memory/evolution/application/repository-memory-evolution-plan-executor';
import {
  RepositoryLivingMemoryCandidateWriter,
  toEvolutionCandidate,
} from '../../src/modules/memory/evolution/application/living-memory-candidate-writer';
import { ExactScopeMemoryEvolutionWriteEligibility } from '../../src/modules/memory/evolution/application/memory-evolution-write-eligibility.port';
import {
  MEMORY_EVOLUTION_REPOSITORY,
  type MemoryEvolutionRepository,
} from '../../src/modules/memory/evolution/application/memory-evolution-repository.port';
import type {
  EvolutionMemoryCandidate,
  MemoryPlanExecutionResult,
  MemoryScope,
  ValidatedMemoryDecision,
} from '../../src/modules/memory/evolution/domain/memory-evolution';
import type { LivingMemoryAssessment } from '../../src/modules/memory/evolution/domain/living-memory';
import { MongooseMemoryEvolutionRepository } from '../../src/modules/memory/evolution/infrastructure/persistence/mongoose-memory-evolution.repository';
import { MemoryEvolutionCandidateDocument } from '../../src/modules/memory/evolution/infrastructure/persistence/memory-evolution-candidate.schema';
import { GrimorioLineageDocument } from '../../src/modules/conversations/infrastructure/persistence/grimorio-lineage.schema';
import {
  closeTestApplication,
  createTestApplication,
  type TestApplication,
} from '../support/create-test-application';

const now = new Date('2026-07-22T12:00:00.000Z');

describe('transactional synthetic candidate-write lifecycle', () => {
  let testApplication: TestApplication;
  let repository: MemoryEvolutionRepository;
  let model: Model<MemoryEvolutionCandidateDocument>;
  let lineages: Model<GrimorioLineageDocument>;
  let connection: Connection;
  let createConversation: CreateConversationUseCase;

  beforeAll(async () => {
    testApplication = await createTestApplication();
    repository = testApplication.app.get(MEMORY_EVOLUTION_REPOSITORY);
    model = testApplication.app.get(getModelToken(MemoryEvolutionCandidateDocument.name));
    lineages = testApplication.app.get(getModelToken(GrimorioLineageDocument.name));
    connection = testApplication.app.get(getConnectionToken());
    createConversation = testApplication.app.get(CreateConversationUseCase);
    await Promise.all([model.init(), lineages.init()]);
  });
  afterEach(async () => model.deleteMany({}).exec());
  afterAll(async () => {
    if (testApplication !== undefined) await closeTestApplication(testApplication);
  });

  it('executes create, cross-conversation correction, and exact forget without activation', async () => {
    const [conversationA, conversationB, conversationC] = await Promise.all([
      createConversation.execute('synthetic-lifecycle-owner'),
      createConversation.execute('synthetic-lifecycle-owner'),
      createConversation.execute('synthetic-lifecycle-owner'),
    ]);
    expect(
      new Set([conversationA.grimorioId, conversationB.grimorioId, conversationC.grimorioId]).size,
    ).toBe(1);
    const scope = {
      ownerId: conversationA.ownerId,
      grimorioId: requireLineage(conversationA.grimorioId),
    };
    const executor = eligibleExecutor(repository, scope);
    const original = candidate('memory-original', 'idempotency-a', scope, conversationA.id);
    await expect(
      execute(executor, scope, original.sourceMessageId, {
        type: 'candidate_plan',
        candidate: original,
      }),
    ).resolves.toEqual({ outcome: 'created', memoryId: original.id });

    const replacement = candidate('memory-replacement', 'idempotency-b', scope, conversationB.id, {
      supersedesMemoryId: original.id,
    });
    const correction: ValidatedMemoryDecision = {
      type: 'correction_plan',
      targetMemoryId: original.id,
      replacement,
    };
    await expect(
      execute(executor, scope, replacement.sourceMessageId, correction),
    ).resolves.toEqual({
      outcome: 'corrected',
      supersededMemoryId: original.id,
      replacementMemoryId: replacement.id,
    });
    await expect(
      execute(executor, scope, replacement.sourceMessageId, correction),
    ).resolves.toEqual({
      outcome: 'already_applied',
      memoryId: replacement.id,
    });

    const forgetting: ValidatedMemoryDecision = {
      type: 'exact_forget_plan',
      targetMemoryId: replacement.id,
    };
    await expect(execute(executor, scope, 'message-c', forgetting)).resolves.toEqual({
      outcome: 'forgotten',
      memoryId: replacement.id,
    });
    await expect(execute(executor, scope, 'message-c', forgetting)).resolves.toEqual({
      outcome: 'already_applied',
      memoryId: replacement.id,
    });

    const documents = await model.find({ ownerId: scope.ownerId }).lean().exec();
    expect(documents).toHaveLength(2);
    expect(documents.some(({ status }) => status === 'active')).toBe(false);
    expect(documents.find(({ _id }) => _id === original.id)).toMatchObject({
      status: 'superseded',
      supersededByMemoryId: replacement.id,
      revision: 2,
    });
    const tombstone = documents.find(({ _id }) => _id === replacement.id);
    expect(tombstone).toMatchObject({ status: 'deleted', revision: 2 });
    expect(tombstone).not.toHaveProperty('claim');
    expect(tombstone).not.toHaveProperty('subject');
    expect(tombstone).not.toHaveProperty('evidence');
  });

  it('allows only one competing correction to win the expected revision', async () => {
    const scope = syntheticScope('concurrency');
    const executor = eligibleExecutor(repository, scope);
    const target = candidate('concurrent-target', 'concurrent-target-key', scope, 'conversation-a');
    await repository.createCandidate(target);
    const decisions = ['one', 'two'].map((suffix): ValidatedMemoryDecision => ({
      type: 'correction_plan',
      targetMemoryId: target.id,
      replacement: candidate(
        `replacement-${suffix}`,
        `replacement-key-${suffix}`,
        scope,
        `conversation-${suffix}`,
        { supersedesMemoryId: target.id },
      ),
    }));
    const results = await Promise.all(
      decisions.map((decision) =>
        execute(
          executor,
          scope,
          decision.type === 'correction_plan' ? decision.replacement.sourceMessageId : 'unused',
          decision,
        ),
      ),
    );
    expect(results.filter(({ outcome }) => outcome === 'corrected')).toHaveLength(1);
    expect(results.filter(({ outcome }) => outcome === 'conflict')).toHaveLength(1);
    await expect(model.countDocuments({ supersedesMemoryId: target.id })).resolves.toBe(1);
  });

  it('rolls back target and replacement when the transaction fails after both writes', async () => {
    class FailingRepository extends MongooseMemoryEvolutionRepository {
      protected override afterCorrectionWrites(session: ClientSession): Promise<void> {
        void session;
        return Promise.reject(new Error('synthetic transaction failure'));
      }
    }
    const scope = syntheticScope('rollback');
    const target = candidate('rollback-target', 'rollback-target-key', scope, 'conversation-a');
    await repository.createCandidate(target);
    const failingRepository = new FailingRepository(model, connection);
    const executor = eligibleExecutor(failingRepository, scope);
    const replacement = candidate(
      'rollback-replacement',
      'rollback-replacement-key',
      scope,
      'conversation-b',
      { supersedesMemoryId: target.id },
    );
    await expect(
      execute(executor, scope, replacement.sourceMessageId, {
        type: 'correction_plan',
        targetMemoryId: target.id,
        replacement,
      }),
    ).rejects.toThrow('synthetic transaction failure');
    await expect(model.findById(target.id).lean().exec()).resolves.toMatchObject({
      status: 'candidate',
      revision: 1,
    });
    await expect(model.findById(replacement.id).lean().exec()).resolves.toBeNull();
  });

  it('never mutates same-named targets from another owner or lineage', async () => {
    const ownedScope = syntheticScope('owned');
    const foreignOwnerScope = { ...ownedScope, ownerId: 'synthetic-foreign-owner' };
    const foreignLineageScope = { ...ownedScope, grimorioId: 'synthetic-foreign-lineage' };
    await repository.createCandidate(
      candidate('foreign-owner-target', 'foreign-owner-key', foreignOwnerScope, 'conversation-a'),
    );
    await repository.createCandidate(
      candidate(
        'foreign-lineage-target',
        'foreign-lineage-key',
        foreignLineageScope,
        'conversation-a',
      ),
    );
    const executor = eligibleExecutor(repository, ownedScope);
    for (const targetMemoryId of ['foreign-owner-target', 'foreign-lineage-target']) {
      await expect(
        execute(executor, ownedScope, 'foreign-correction-message', {
          type: 'correction_plan',
          targetMemoryId,
          replacement: candidate(
            `replacement-for-${targetMemoryId}`,
            `replacement-key-for-${targetMemoryId}`,
            ownedScope,
            'conversation-b',
            {
              sourceMessageId: 'foreign-correction-message',
              supersedesMemoryId: targetMemoryId,
            },
          ),
        }),
      ).resolves.toEqual({ outcome: 'not_executable', reason: 'target_not_found' });
      await expect(
        execute(executor, ownedScope, 'foreign-message', {
          type: 'exact_forget_plan',
          targetMemoryId,
        }),
      ).resolves.toEqual({ outcome: 'not_executable', reason: 'target_not_executable' });
    }
    expect(await model.countDocuments({ status: 'candidate' })).toBe(2);
  });

  it('persists living-memory facets idempotently and blocks activation of assistant hypotheses', async () => {
    const scope = syntheticScope('living');
    const eligibility = new ExactScopeMemoryEvolutionWriteEligibility([scope]);
    const writer = new RepositoryLivingMemoryCandidateWriter(repository, eligibility);
    const direct = livingAssessment(scope);
    const input = {
      assessment: direct,
      sourceMessageId: 'living-message-a',
      observedAt: now,
    };
    await expect(writer.write(input)).resolves.toMatchObject({ outcome: 'created' });
    await expect(writer.write(input)).resolves.toMatchObject({ outcome: 'already_applied' });
    const directCandidate = toEvolutionCandidate(direct, input.sourceMessageId, now)!;
    await expect(repository.findOwnedCandidate(directCandidate.id, scope)).resolves.toMatchObject({
      livingMemory: {
        disposition: 'observed',
        originalKind: 'episode',
        facets: [
          { kind: 'event', attribution: 'user_stated' },
          { kind: 'emotion', attribution: 'user_stated' },
        ],
      },
    });
    await expect(
      repository.activateOwnedCandidate?.(directCandidate.id, scope, now),
    ).resolves.toMatchObject({ status: 'active' });

    const sensitive = livingAssessment(scope, false, 'sensitive');
    const sensitiveCandidate = toEvolutionCandidate(sensitive, 'living-message-sensitive', now)!;
    await expect(
      writer.write({
        assessment: sensitive,
        sourceMessageId: 'living-message-sensitive',
        observedAt: now,
      }),
    ).resolves.toMatchObject({ outcome: 'created' });
    await expect(
      repository.activateOwnedCandidate?.(sensitiveCandidate.id, scope, now),
    ).resolves.toMatchObject({ status: 'active', sensitivity: 'sensitive' });

    const interpreted = livingAssessment(scope, true);
    const interpretedCandidate = toEvolutionCandidate(interpreted, 'living-message-b', now)!;
    await repository.createCandidate(interpretedCandidate);
    await expect(
      repository.activateOwnedCandidate?.(interpretedCandidate.id, scope, now),
    ).resolves.toMatchObject({ status: 'candidate' });
    await expect(model.countDocuments({ ownerId: scope.ownerId })).resolves.toBe(3);
  });

  it('retrieves an activated living memory across conversations without crossing owner scope', async () => {
    const scope = syntheticScope('cross-conversation-retrieval');
    const foreignScope = { ...scope, ownerId: 'synthetic-foreign-retrieval-owner' };
    const owned = candidate('active-owned', 'active-owned-key', scope, 'conversation-old', {
      kind: 'episode',
      claim: 'Participó en su primer campeonato y se sintió emocionada y nerviosa.',
    });
    const foreign = candidate(
      'active-foreign',
      'active-foreign-key',
      foreignScope,
      'conversation-foreign',
      { kind: 'episode' },
    );
    await repository.createCandidate(owned);
    await repository.createCandidate(foreign);
    await repository.activateOwnedCandidate?.(owned.id, scope, now);
    await repository.activateOwnedCandidate?.(foreign.id, foreignScope, now);

    await expect(
      repository.listOwnedActiveForContext?.({
        scope,
        asOf: new Date('2026-07-22T12:01:00.000Z'),
        currentSourceMessageId: 'message-from-new-conversation',
        limit: 10,
      }),
    ).resolves.toMatchObject([
      {
        id: owned.id,
        ownerId: scope.ownerId,
        grimorioId: scope.grimorioId,
        status: 'active',
      },
    ]);
  });
});

function livingAssessment(
  scope: MemoryScope,
  withHypothesis = false,
  sensitivity: 'normal' | 'sensitive' | 'highly_sensitive' = 'normal',
): LivingMemoryAssessment {
  const messageId = withHypothesis
    ? 'living-message-b'
    : sensitivity === 'normal'
      ? 'living-message-a'
      : 'living-message-sensitive';
  return {
    disposition: withHypothesis || sensitivity !== 'normal' ? 'candidate' : 'observed',
    reasonCodes: ['significant_user_narrative'],
    candidate: {
      schemaVersion: 1,
      ...scope,
      kind: 'episode',
      narrative: 'Participó en su primer campeonato y se sintió emocionada y nerviosa.',
      authority: 'user_narrated',
      temporalScope: 'durable',
      sensitivity,
      salienceSignals: ['life_event', 'emotional_salience'],
      evidence: [
        {
          ...scope,
          conversationId: 'living-conversation-a',
          messageId,
          role: 'user',
          observedAt: now.toISOString(),
        },
      ],
      facets: [
        {
          kind: 'event',
          content: 'Participó en su primer campeonato.',
          attribution: 'user_stated',
          evidenceMessageIds: [messageId],
        },
        {
          kind: withHypothesis ? 'interpretation' : 'emotion',
          content: withHypothesis
            ? 'Quizá el campeonato cambió su confianza.'
            : 'Se sintió emocionada y nerviosa.',
          attribution: withHypothesis ? 'assistant_hypothesis' : 'user_stated',
          evidenceMessageIds: [messageId],
        },
      ],
    },
  };
}

function candidate(
  id: string,
  idempotencyKey: string,
  scope: MemoryScope,
  conversationId: string,
  overrides: Partial<EvolutionMemoryCandidate> = {},
): EvolutionMemoryCandidate {
  return {
    id,
    ...scope,
    idempotencyKey,
    sourceMessageId: `source-${id}`,
    promptVersion: 'memory-curator-v1.1.1',
    kind: 'preference',
    status: 'candidate',
    claim: `Synthetic claim ${id}`,
    subject: 'user',
    evidence: [
      {
        ...scope,
        conversationId,
        messageId: `evidence-${id}`,
        role: 'user',
        observedAt: now.toISOString(),
      },
    ],
    explicitness: 'explicit_statement',
    temporalScope: 'durable',
    sensitivity: 'normal',
    validFrom: now,
    version: 1,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

function eligibleExecutor(
  repository: MemoryEvolutionRepository,
  scope: MemoryScope,
): RepositoryMemoryEvolutionPlanExecutor {
  return new RepositoryMemoryEvolutionPlanExecutor(
    repository,
    new ExactScopeMemoryEvolutionWriteEligibility([scope]),
  );
}

function execute(
  executor: RepositoryMemoryEvolutionPlanExecutor,
  scope: MemoryScope,
  sourceMessageId: string,
  decision: ValidatedMemoryDecision,
): Promise<MemoryPlanExecutionResult> {
  return executor.execute({ ...scope, sourceMessageId, decision, observedAt: now });
}

function syntheticScope(suffix: string): MemoryScope {
  return { ownerId: `synthetic-owner-${suffix}`, grimorioId: `synthetic-lineage-${suffix}` };
}

function requireLineage(value: string | undefined): string {
  if (value === undefined) throw new Error('Synthetic conversation lineage missing');
  return value;
}
