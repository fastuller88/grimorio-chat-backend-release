import { getModelToken } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import { CreateConversationUseCase } from '../../src/modules/conversations/application/create-conversation.use-case';
import {
  GRIMORIO_SCOPE_RESOLVER,
  type GrimorioScopeResolverPort,
} from '../../src/modules/conversations/application/grimorio-scope-resolver.port';
import { ConversationDocument } from '../../src/modules/conversations/infrastructure/persistence/conversation.schema';
import { GrimorioLineageDocument } from '../../src/modules/conversations/infrastructure/persistence/grimorio-lineage.schema';
import {
  closeTestApplication,
  createTestApplication,
  type TestApplication,
} from '../support/create-test-application';

describe('durable Grimorio lineage', () => {
  let testApplication: TestApplication;
  let resolver: GrimorioScopeResolverPort;
  let createConversation: CreateConversationUseCase;
  let conversations: Model<ConversationDocument>;
  let lineages: Model<GrimorioLineageDocument>;

  beforeAll(async () => {
    testApplication = await createTestApplication();
    resolver = testApplication.app.get(GRIMORIO_SCOPE_RESOLVER);
    createConversation = testApplication.app.get(CreateConversationUseCase);
    conversations = testApplication.app.get(getModelToken(ConversationDocument.name));
    lineages = testApplication.app.get(getModelToken(GrimorioLineageDocument.name));
    await Promise.all([conversations.init(), lineages.init()]);
  });
  afterAll(async () => {
    if (testApplication !== undefined) await closeTestApplication(testApplication);
  });

  it('converges concurrent default creation and separates owners', async () => {
    const indexes = await lineages.collection.indexes();
    expect(indexes).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          key: { ownerId: 1, isDefault: 1, status: 1 },
          unique: true,
          partialFilterExpression: { isDefault: true, status: 'active' },
        }),
      ]),
    );
    const [first, concurrent, foreign] = await Promise.all([
      resolver.resolveDefaultOwnerScope('lineage-owner-a'),
      resolver.resolveDefaultOwnerScope('lineage-owner-a'),
      resolver.resolveDefaultOwnerScope('lineage-owner-b'),
    ]);
    expect(concurrent.grimorioId).toBe(first.grimorioId);
    expect(foreign.grimorioId).not.toBe(first.grimorioId);
    await expect(
      lineages.countDocuments({ ownerId: 'lineage-owner-a', status: 'active', isDefault: true }),
    ).resolves.toBe(1);
  });

  it('assigns the same default lineage to new and historical conversations owner-safely', async () => {
    const indexes = await conversations.collection.indexes();
    expect(indexes).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ key: { ownerId: 1, grimorioId: 1, _id: 1 } }),
      ]),
    );
    const [first, second] = await Promise.all([
      createConversation.execute('conversation-owner-a'),
      createConversation.execute('conversation-owner-a'),
    ]);
    expect(second.grimorioId).toBe(first.grimorioId);

    await conversations.create({
      _id: 'historical-conversation',
      ownerId: 'conversation-owner-a',
      createdAt: new Date('2026-07-20T12:00:00.000Z'),
      updatedAt: new Date('2026-07-20T12:00:00.000Z'),
      deletedAt: null,
    });
    const [lazyFirst, lazyConcurrent] = await Promise.all([
      resolver.resolveOwnedConversationScope({
        ownerId: 'conversation-owner-a',
        conversationId: 'historical-conversation',
      }),
      resolver.resolveOwnedConversationScope({
        ownerId: 'conversation-owner-a',
        conversationId: 'historical-conversation',
      }),
    ]);
    expect(lazyFirst).toEqual(lazyConcurrent);
    expect(lazyFirst?.grimorioId).toBe(first.grimorioId);

    await conversations.create({
      _id: 'already-assigned-conversation',
      ownerId: 'conversation-owner-a',
      grimorioId: 'preexisting-lineage',
      createdAt: new Date('2026-07-20T12:00:00.000Z'),
      updatedAt: new Date('2026-07-20T12:00:00.000Z'),
      deletedAt: null,
    });
    await expect(
      resolver.resolveOwnedConversationScope({
        ownerId: 'conversation-owner-a',
        conversationId: 'already-assigned-conversation',
      }),
    ).resolves.toEqual({
      ownerId: 'conversation-owner-a',
      grimorioId: 'preexisting-lineage',
    });
    await expect(
      resolver.resolveOwnedConversationScope({
        ownerId: 'conversation-owner-b',
        conversationId: 'historical-conversation',
      }),
    ).resolves.toBeNull();
  });
});
