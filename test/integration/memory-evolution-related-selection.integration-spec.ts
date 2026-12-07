import { getModelToken } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import {
  MEMORY_EVOLUTION_REPOSITORY,
  type MemoryEvolutionRepository,
} from '../../src/modules/memory/evolution/application/memory-evolution-repository.port';
import { MemoryEvolutionCandidateDocument } from '../../src/modules/memory/evolution/infrastructure/persistence/memory-evolution-candidate.schema';
import {
  closeTestApplication,
  createTestApplication,
  type TestApplication,
} from '../support/create-test-application';

describe('MongooseMemoryEvolutionRepository related selection', () => {
  let testApplication: TestApplication;
  let repository: MemoryEvolutionRepository;
  let model: Model<MemoryEvolutionCandidateDocument>;

  beforeAll(async () => {
    testApplication = await createTestApplication();
    repository = testApplication.app.get<MemoryEvolutionRepository>(MEMORY_EVOLUTION_REPOSITORY);
    model = testApplication.app.get<Model<MemoryEvolutionCandidateDocument>>(
      getModelToken(MemoryEvolutionCandidateDocument.name),
    );
    await model.init();
  });
  afterAll(async () => {
    if (testApplication !== undefined) await closeTestApplication(testApplication);
  });

  it('filters scope, lifecycle state, deletion, and expiration before mapping bounded rows', async () => {
    const indexes = await model.collection.indexes();
    expect(indexes).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          key: {
            ownerId: 1,
            grimorioId: 1,
            status: 1,
            deletedAt: 1,
            expiresAt: 1,
            updatedAt: -1,
            _id: 1,
          },
        }),
      ]),
    );
    const now = new Date('2026-07-22T12:00:00.000Z');
    await model.insertMany([
      document('eligible-candidate'),
      document('eligible-active', { status: 'active' }),
      document('foreign-owner', { ownerId: 'owner-foreign' }),
      document('foreign-grimorio', { grimorioId: 'grimorio-foreign' }),
      document('deleted', { status: 'deleted', deletedAt: now }),
      document('superseded', { status: 'superseded' }),
      document('stale', { status: 'stale' }),
      document('expired', { expiresAt: new Date('2026-07-22T11:59:59.000Z') }),
    ]);

    const result = await repository.listEligibleRelatedCandidates(
      { ownerId: 'owner-selection', grimorioId: 'grimorio-selection' },
      now,
      20,
    );

    expect(result.items.map(({ id }) => id).sort()).toEqual([
      'eligible-active',
      'eligible-candidate',
    ]);
    expect(result.items).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          ownerId: 'owner-selection',
          grimorioId: 'grimorio-selection',
          evidenceMessageIds: ['evidence-1', 'evidence-2'],
          independentOccurrenceCount: 2,
          firstObservedAt: '2026-07-19T12:00:00.000Z',
          lastObservedAt: '2026-07-21T12:00:00.000Z',
        }),
      ]),
    );
  });

  it('applies the initial limit with deterministic updatedAt and ID ordering', async () => {
    await model.insertMany([
      document('stable-b', {
        ownerId: 'owner-limit',
        updatedAt: new Date('2026-07-22T10:00:00.000Z'),
      }),
      document('stable-a', {
        ownerId: 'owner-limit',
        updatedAt: new Date('2026-07-22T10:00:00.000Z'),
      }),
      document('newest', {
        ownerId: 'owner-limit',
        updatedAt: new Date('2026-07-22T11:00:00.000Z'),
      }),
    ]);
    const scope = { ownerId: 'owner-limit', grimorioId: 'grimorio-selection' };
    const first = await repository.listEligibleRelatedCandidates(
      scope,
      new Date('2026-07-22T12:00:00.000Z'),
      2,
    );
    const second = await repository.listEligibleRelatedCandidates(
      scope,
      new Date('2026-07-22T12:00:00.000Z'),
      2,
    );
    expect(first.items.map(({ id }) => id)).toEqual(['newest', 'stable-a']);
    expect(first.poolTruncated).toBe(true);
    expect(second).toEqual(first);
  });

  it('limits laboratory candidates to evidence from the selected conversation', async () => {
    await model.insertMany([
      document('from-selected-conversation', {
        ownerId: 'owner-conversation-filter',
        evidence: [
          {
            messageId: 'selected-message',
            conversationId: 'conversation-selected',
            observedAt: '2026-07-21T12:00:00.000Z',
          },
        ],
      }),
      document('from-another-conversation', {
        ownerId: 'owner-conversation-filter',
        evidence: [
          {
            messageId: 'other-message',
            conversationId: 'conversation-other',
            observedAt: '2026-07-21T12:00:00.000Z',
          },
        ],
      }),
      document('shared-across-conversations', {
        ownerId: 'owner-conversation-filter',
        evidence: [
          {
            messageId: 'shared-selected-message',
            conversationId: 'conversation-selected',
            observedAt: '2026-07-20T12:00:00.000Z',
          },
          {
            messageId: 'shared-other-message',
            conversationId: 'conversation-other',
            observedAt: '2026-07-21T12:00:00.000Z',
          },
        ],
      }),
    ]);

    const result = await repository.listEligibleRelatedCandidates(
      {
        ownerId: 'owner-conversation-filter',
        grimorioId: 'grimorio-selection',
      },
      new Date('2026-07-22T12:00:00.000Z'),
      20,
      'conversation-selected',
    );

    expect(result.items.map(({ id }) => id).sort()).toEqual([
      'from-selected-conversation',
      'shared-across-conversations',
    ]);
    expect(result.poolTruncated).toBe(false);
  });

  function document(
    id: string,
    overrides: Partial<MemoryEvolutionCandidateDocument> = {},
  ): MemoryEvolutionCandidateDocument {
    return {
      _id: id,
      ownerId: 'owner-selection',
      grimorioId: 'grimorio-selection',
      idempotencyKey: `key-${id}`,
      sourceMessageId: `source-${id}`,
      promptVersion: 'memory-curator-v1.1.1',
      kind: 'preference',
      status: 'candidate',
      claim: `Synthetic claim ${id}`,
      subject: 'user',
      evidence: [
        {
          messageId: 'evidence-1',
          conversationId: 'conversation-b',
          observedAt: '2026-07-21T12:00:00.000Z',
        },
        {
          messageId: 'evidence-2',
          conversationId: 'conversation-a',
          observedAt: '2026-07-19T12:00:00.000Z',
        },
      ],
      explicitness: 'explicit_statement',
      temporalScope: 'durable',
      sensitivity: 'normal',
      validFrom: new Date('2026-07-20T12:00:00.000Z'),
      revision: 1,
      createdAt: new Date('2026-07-20T12:00:00.000Z'),
      updatedAt: new Date('2026-07-21T12:00:00.000Z'),
      deletedAt: null,
      ...overrides,
    };
  }
});
