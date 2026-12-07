import { getModelToken } from '@nestjs/mongoose';
import type { Model } from 'mongoose';

import {
  CONTINUITY_CHAPTER_RETENTION_LIMIT,
  CONTINUITY_CHAPTER_STORE,
  type ContinuityChapterRecord,
  type ContinuityChapterStorePort,
} from '../../src/modules/conversations/application/continuity-chapter-store.port';
import { ContinuityChapterSetDocument } from '../../src/modules/conversations/infrastructure/persistence/continuity-chapter-set.schema';
import {
  closeTestApplication,
  createTestApplication,
  type TestApplication,
} from '../support/create-test-application';

describe('MongooseContinuityChapterStore', () => {
  let testApplication: TestApplication;
  let store: ContinuityChapterStorePort;

  beforeAll(async () => {
    testApplication = await createTestApplication();
    store = testApplication.app.get<ContinuityChapterStorePort>(CONTINUITY_CHAPTER_STORE);
    const model = testApplication.app.get<Model<ContinuityChapterSetDocument>>(
      getModelToken(ContinuityChapterSetDocument.name),
    );
    await model.init();
  });

  afterAll(async () => {
    if (testApplication !== undefined) await closeTestApplication(testApplication);
  });

  it('appends one immutable source chapter and filters every read by owner and Grimorio', async () => {
    const input = chapter('owner-create', 'grimorio-create', 'conversation-create', 1);

    const created = await store.appendOwned(input);

    expect(created).toEqual({ outcome: 'created', chapter: input });
    await expect(
      store.readOwnedSource({
        ownerId: input.ownerId,
        grimorioId: input.grimorioId,
        sourceFingerprint: input.source.fingerprint,
      }),
    ).resolves.toEqual(input);
    await expect(
      store.readOwnedSource({
        ownerId: 'foreign-owner',
        grimorioId: input.grimorioId,
        sourceFingerprint: input.source.fingerprint,
      }),
    ).resolves.toBeNull();
    await expect(
      store.readOwnedSource({
        ownerId: input.ownerId,
        grimorioId: 'foreign-grimorio',
        sourceFingerprint: input.source.fingerprint,
      }),
    ).resolves.toBeNull();
  });

  it('converges identical concurrent appends without duplicating a chapter', async () => {
    const input = chapter('owner-concurrent', 'grimorio-concurrent', 'conversation-concurrent', 1);

    const results = await Promise.all([store.appendOwned(input), store.appendOwned(input)]);

    expect(results.filter(({ outcome }) => outcome === 'created')).toHaveLength(1);
    expect(results.filter(({ outcome }) => outcome === 'unchanged')).toHaveLength(1);
    await expect(
      store.listOwnedRecent({
        ownerId: input.ownerId,
        grimorioId: input.grimorioId,
        asOf: new Date('2026-08-05T00:00:00.000Z'),
        limit: 10,
      }),
    ).resolves.toHaveLength(1);
  });

  it('keeps a bounded retained set and returns available chapters newest first', async () => {
    const ownerId = 'owner-retention';
    const grimorioId = 'grimorio-retention';
    for (let index = 0; index < CONTINUITY_CHAPTER_RETENTION_LIMIT + 2; index += 1) {
      await store.appendOwned(chapter(ownerId, grimorioId, `conversation-${index}`, index));
    }

    const recent = await store.listOwnedRecent({
      ownerId,
      grimorioId,
      asOf: new Date('2026-08-05T00:00:00.000Z'),
      limit: CONTINUITY_CHAPTER_RETENTION_LIMIT + 10,
    });

    expect(recent).toHaveLength(CONTINUITY_CHAPTER_RETENTION_LIMIT);
    expect(recent[0]?.source.conversationId).toBe(
      `conversation-${CONTINUITY_CHAPTER_RETENTION_LIMIT + 1}`,
    );
    expect(recent.at(-1)?.source.conversationId).toBe('conversation-2');
    await expect(
      store.listOwnedRecent({
        ownerId,
        grimorioId,
        asOf: new Date('2026-08-04T00:00:02.500Z'),
        limit: 10,
      }),
    ).resolves.toHaveLength(1);
  });

  it('does not let a late old source evict a newer retained chapter', async () => {
    const ownerId = 'owner-late-source';
    const grimorioId = 'grimorio-late-source';
    for (let index = 1; index <= CONTINUITY_CHAPTER_RETENTION_LIMIT; index += 1) {
      await store.appendOwned(chapter(ownerId, grimorioId, `conversation-${index}`, index));
    }
    await expect(
      store.appendOwned(chapter(ownerId, grimorioId, 'conversation-late-old', 0)),
    ).resolves.toEqual({ outcome: 'discarded_retention' });

    const recent = await store.listOwnedRecent({
      ownerId,
      grimorioId,
      asOf: new Date('2026-08-05T00:00:00.000Z'),
      limit: CONTINUITY_CHAPTER_RETENTION_LIMIT,
    });

    expect(recent).toHaveLength(CONTINUITY_CHAPTER_RETENTION_LIMIT);
    expect(recent[0]?.source.conversationId).toBe(
      `conversation-${CONTINUITY_CHAPTER_RETENTION_LIMIT}`,
    );
    expect(recent.at(-1)?.source.conversationId).toBe('conversation-1');
    expect(recent.map(({ source }) => source.conversationId)).not.toContain(
      'conversation-late-old',
    );
  });

  it('deletes only chapters from the exact owned conversation', async () => {
    const ownerId = 'owner-delete';
    const grimorioId = 'grimorio-delete';
    await store.appendOwned(chapter(ownerId, grimorioId, 'conversation-delete', 1));
    await store.appendOwned(chapter(ownerId, grimorioId, 'conversation-keep', 2));
    await store.appendOwned(chapter('foreign-owner', grimorioId, 'conversation-delete', 3));

    await store.deleteOwnedConversation({ ownerId, conversationId: 'conversation-delete' });

    const ownedAfterDeletion = await store.listOwnedRecent({
      ownerId,
      grimorioId,
      asOf: new Date('2026-08-05T00:00:00.000Z'),
      limit: 10,
    });
    expect(ownedAfterDeletion).toHaveLength(1);
    expect(ownedAfterDeletion[0]?.ownerId).toBe(ownerId);
    expect(ownedAfterDeletion[0]?.source.conversationId).toBe('conversation-keep');
    await expect(
      store.listOwnedRecent({
        ownerId: 'foreign-owner',
        grimorioId,
        asOf: new Date('2026-08-05T00:00:00.000Z'),
        limit: 10,
      }),
    ).resolves.toHaveLength(1);
  });
});

function chapter(
  ownerId: string,
  grimorioId: string,
  conversationId: string,
  offsetSeconds: number,
): ContinuityChapterRecord {
  const fingerprint = offsetSeconds.toString(16).padStart(64, '0');
  const through = new Date(Date.UTC(2026, 7, 4, 0, 0, offsetSeconds));
  return Object.freeze({
    ownerId,
    grimorioId,
    content: `Synthetic continuity chapter ${offsetSeconds}.`,
    source: Object.freeze({
      conversationId,
      firstTurnId: `user-${offsetSeconds}`,
      lastTurnId: `assistant-${offsetSeconds}`,
      turnCount: 2,
      from: new Date(through.getTime() - 500),
      through,
      fingerprint,
    }),
    generation: Object.freeze({
      model: 'gpt-5.4-mini-2026-03-17',
      instructionId: 'continuity-chapter-mini',
      instructionVersion: '1.0.0',
      instructionHash: 'f'.repeat(64),
    }),
    generatedAt: new Date(through.getTime() + 100),
  });
}
