import { getModelToken } from '@nestjs/mongoose';
import type { Model } from 'mongoose';

import {
  MEMORY_REPOSITORY,
  type MemoryRepository,
} from '../../src/modules/memory/application/ports/memory-repository';
import type { Memory } from '../../src/modules/memory/domain/memory';
import {
  MEMORY_CONTEXT_QUERY_PORT,
  type MemoryContextQueryPort,
} from '../../src/modules/memory/application/memory-context-query.port';
import { MemoryDocument } from '../../src/modules/memory/infrastructure/persistence/memory.schema';
import {
  closeTestApplication,
  createTestApplication,
  type TestApplication,
} from '../support/create-test-application';

describe('MongooseMemoryRepository', () => {
  let testApplication: TestApplication;
  let repository: MemoryRepository;
  let contextQuery: MemoryContextQueryPort;
  let model: Model<MemoryDocument>;

  beforeAll(async () => {
    testApplication = await createTestApplication();
    repository = testApplication.app.get<MemoryRepository>(MEMORY_REPOSITORY);
    contextQuery = testApplication.app.get<MemoryContextQueryPort>(MEMORY_CONTEXT_QUERY_PORT);
    model = testApplication.app.get<Model<MemoryDocument>>(getModelToken(MemoryDocument.name));
    await model.init();
  });

  afterAll(async () => {
    if (testApplication !== undefined) {
      await closeTestApplication(testApplication);
    }
  });

  it('converges concurrent equivalent proposals and rejects semantic reuse', async () => {
    const first = memory({ id: '10000000-0000-4000-8000-000000000001' });
    const second = memory({ id: '10000000-0000-4000-8000-000000000002' });

    const results = await Promise.all([repository.create(first), repository.create(second)]);

    expect(results.map((result) => result.outcome).sort()).toEqual(['created', 'existing']);
    const ids = results.flatMap((result) =>
      result.outcome === 'conflict' ? [] : [result.memory.id],
    );
    expect(new Set(ids).size).toBe(1);
    await expect(
      repository.create(
        memory({ id: '10000000-0000-4000-8000-000000000003', content: 'Different meaning' }),
      ),
    ).resolves.toEqual({ outcome: 'conflict' });
  });

  it('filters every active read and state transition by owner', async () => {
    const created = await repository.create(
      memory({
        id: '20000000-0000-4000-8000-000000000001',
        clientMemoryId: 'owner-filter-memory',
      }),
    );
    expect(created.outcome).toBe('created');

    await expect(
      repository.findOwnedActiveById('20000000-0000-4000-8000-000000000001', 'owner-foreign'),
    ).resolves.toBeNull();
    await expect(
      repository.confirmOwned(
        '20000000-0000-4000-8000-000000000001',
        'owner-foreign',
        new Date('2026-07-18T10:01:00.000Z'),
      ),
    ).resolves.toBeNull();
    await expect(
      repository.correctOwned(
        '20000000-0000-4000-8000-000000000001',
        'owner-foreign',
        1,
        'Foreign correction',
        new Date('2026-07-18T10:02:00.000Z'),
      ),
    ).resolves.toEqual({ outcome: 'not_found' });
    await expect(
      repository.deleteOwned(
        '20000000-0000-4000-8000-000000000001',
        'owner-foreign',
        new Date('2026-07-18T10:03:00.000Z'),
      ),
    ).resolves.toBe('not_found');
  });

  it('confirms and corrects idempotently while rejecting stale competing input', async () => {
    const id = '30000000-0000-4000-8000-000000000001';
    await repository.create(memory({ id, clientMemoryId: 'lifecycle-memory' }));

    const [firstConfirm, secondConfirm] = await Promise.all([
      repository.confirmOwned(id, 'owner-memory', new Date('2026-07-18T11:00:00.000Z')),
      repository.confirmOwned(id, 'owner-memory', new Date('2026-07-18T11:00:00.000Z')),
    ]);
    expect(firstConfirm).toMatchObject({ status: 'confirmed', version: 2 });
    expect(secondConfirm).toMatchObject({ status: 'confirmed', version: 2 });

    const corrected = await repository.correctOwned(
      id,
      'owner-memory',
      2,
      'Corrected memory content',
      new Date('2026-07-18T11:01:00.000Z'),
    );
    const retry = await repository.correctOwned(
      id,
      'owner-memory',
      2,
      'Corrected memory content',
      new Date('2026-07-18T11:02:00.000Z'),
    );
    const conflict = await repository.correctOwned(
      id,
      'owner-memory',
      2,
      'Competing stale correction',
      new Date('2026-07-18T11:03:00.000Z'),
    );

    expect(corrected).toMatchObject({
      outcome: 'updated',
      memory: { content: 'Corrected memory content', version: 3 },
    });
    expect(retry).toMatchObject({
      outcome: 'existing',
      memory: { content: 'Corrected memory content', version: 3 },
    });
    expect(conflict).toEqual({ outcome: 'conflict' });
  });

  it('removes sensitive content and provenance but keeps a minimal idempotency tombstone', async () => {
    const id = '40000000-0000-4000-8000-000000000001';
    await repository.create(memory({ id, clientMemoryId: 'delete-memory' }));

    await expect(
      repository.deleteOwned(id, 'owner-memory', new Date('2026-07-18T12:00:00.000Z')),
    ).resolves.toBe('deleted');
    await expect(
      repository.deleteOwned(id, 'owner-memory', new Date('2026-07-18T12:01:00.000Z')),
    ).resolves.toBe('existing');
    await expect(repository.findOwnedActiveById(id, 'owner-memory')).resolves.toBeNull();
    await expect(repository.exportOwnedActive('owner-memory', 10_001)).resolves.not.toEqual(
      expect.arrayContaining([expect.objectContaining({ id })]),
    );

    const tombstone = await model.findById(id).lean().exec();
    expect(tombstone).toMatchObject({ _id: id, ownerId: 'owner-memory' });
    expect(tombstone).not.toHaveProperty('content');
    expect(tombstone).not.toHaveProperty('origin');
    expect(tombstone).not.toHaveProperty('status');
    expect(tombstone).not.toHaveProperty('sourceConversationId');
    expect(tombstone).not.toHaveProperty('sourceMessageId');
  });

  it('pages active memories deterministically without crossing owners', async () => {
    for (let index = 1; index <= 3; index += 1) {
      await repository.create(
        memory({
          id: `50000000-0000-4000-8000-00000000000${index}`,
          ownerId: 'owner-pages',
          clientMemoryId: `page-memory-${index}`,
          createdAt: new Date(`2026-07-18T13:0${index}:00.000Z`),
          updatedAt: new Date(`2026-07-18T13:0${index}:00.000Z`),
        }),
      );
    }
    await repository.create(
      memory({
        id: '50000000-0000-4000-8000-000000000009',
        ownerId: 'owner-other-pages',
        clientMemoryId: 'foreign-page-memory',
      }),
    );

    const first = await repository.listOwnedActive('owner-pages', null, 2);
    const second = await repository.listOwnedActive('owner-pages', first.nextPosition, 2);

    expect(first.items).toHaveLength(2);
    expect(second.items).toHaveLength(1);
    expect(second.nextPosition).toBeNull();
    expect([...first.items, ...second.items].every((item) => item.ownerId === 'owner-pages')).toBe(
      true,
    );
  });

  it('reconstructs context with owner, as-of, current-turn, and deletion filters', async () => {
    const asOf = new Date('2026-07-19T10:00:00.000Z');
    await repository.create(
      memory({
        id: '80000000-0000-4000-8000-000000000001',
        ownerId: 'owner-context',
        clientMemoryId: 'context-confirmed',
        status: 'confirmed',
        kind: 'shared_world',
        createdAt: new Date('2026-07-19T09:00:00.000Z'),
        updatedAt: new Date('2026-07-19T09:00:00.000Z'),
      }),
    );
    await repository.create(
      memory({
        id: '80000000-0000-4000-8000-000000000002',
        ownerId: 'owner-context',
        clientMemoryId: 'context-proposed',
        createdAt: new Date('2026-07-19T09:01:00.000Z'),
        updatedAt: new Date('2026-07-19T09:01:00.000Z'),
      }),
    );
    await repository.create(
      memory({
        id: '80000000-0000-4000-8000-000000000003',
        ownerId: 'owner-context',
        clientMemoryId: 'context-current-turn',
        provenance: {
          conversationId: 'context-conversation',
          messageId: 'current-message',
        },
        sources: [
          {
            conversationId: 'context-conversation',
            messageId: 'current-message',
            role: 'origin',
          },
        ],
        createdAt: new Date('2026-07-19T09:02:00.000Z'),
        updatedAt: new Date('2026-07-19T09:02:00.000Z'),
      }),
    );
    await repository.create(
      memory({
        id: '80000000-0000-4000-8000-000000000004',
        ownerId: 'owner-context',
        clientMemoryId: 'context-future',
        createdAt: new Date('2026-07-19T11:00:00.000Z'),
        updatedAt: new Date('2026-07-19T11:00:00.000Z'),
      }),
    );
    await repository.create(
      memory({
        id: '80000000-0000-4000-8000-000000000005',
        ownerId: 'foreign-context',
        clientMemoryId: 'context-foreign',
        createdAt: new Date('2026-07-19T09:03:00.000Z'),
        updatedAt: new Date('2026-07-19T09:03:00.000Z'),
      }),
    );
    await repository.create(
      memory({
        id: '80000000-0000-4000-8000-000000000006',
        ownerId: 'owner-context',
        clientMemoryId: 'context-deleted',
        createdAt: new Date('2026-07-19T09:04:00.000Z'),
        updatedAt: new Date('2026-07-19T09:04:00.000Z'),
      }),
    );
    await repository.deleteOwned(
      '80000000-0000-4000-8000-000000000006',
      'owner-context',
      new Date('2026-07-19T09:05:00.000Z'),
    );

    await expect(
      contextQuery.readOwned({
        ownerId: 'owner-context',
        conversationId: 'conversation-context',
        asOf,
        currentSourceMessageId: 'current-message',
        limit: 100,
      }),
    ).resolves.toEqual([
      expect.objectContaining({
        id: '80000000-0000-4000-8000-000000000002',
        status: 'proposed',
      }),
      expect.objectContaining({
        id: '80000000-0000-4000-8000-000000000001',
        status: 'confirmed',
        kind: 'shared_world',
      }),
    ]);
  });

  function memory(overrides: Partial<Memory> = {}): Memory {
    return {
      id: '10000000-0000-4000-8000-000000000001',
      ownerId: 'owner-memory',
      clientMemoryId: 'concurrent-memory',
      content: 'The user may prefer concise answers.',
      origin: 'model_inference',
      status: 'proposed',
      provenance: {
        conversationId: '60000000-0000-4000-8000-000000000001',
        messageId: '70000000-0000-4000-8000-000000000001',
      },
      kind: 'general',
      confidence: 0.5,
      sources: [
        {
          conversationId: '60000000-0000-4000-8000-000000000001',
          messageId: '70000000-0000-4000-8000-000000000001',
          role: 'origin',
        },
      ],
      version: 1,
      createdAt: new Date('2026-07-18T10:00:00.000Z'),
      updatedAt: new Date('2026-07-18T10:00:00.000Z'),
      ...overrides,
    };
  }
});
