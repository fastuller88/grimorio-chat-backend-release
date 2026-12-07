import { getModelToken } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import {
  SAVED_RESPONSE_REPOSITORY,
  type SavedResponseRepository,
} from '../../src/modules/conversations/application/ports/saved-response-repository';
import { AssistantResponseDocument } from '../../src/modules/conversations/infrastructure/persistence/assistant-response.schema';
import { SavedResponseDocument } from '../../src/modules/conversations/infrastructure/persistence/saved-response.schema';
import {
  closeTestApplication,
  createTestApplication,
  type TestApplication,
} from '../support/create-test-application';

describe('MongooseSavedResponseRepository', () => {
  let testApplication: TestApplication;
  let repository: SavedResponseRepository;
  let responses: Model<AssistantResponseDocument>;
  let savedDocuments: Model<SavedResponseDocument>;

  beforeAll(async () => {
    testApplication = await createTestApplication();
    repository = testApplication.app.get(SAVED_RESPONSE_REPOSITORY);
    responses = testApplication.app.get(getModelToken(AssistantResponseDocument.name));
    savedDocuments = testApplication.app.get(getModelToken(SavedResponseDocument.name));
    await Promise.all([responses.init(), savedDocuments.init()]);
  });

  afterAll(async () => closeTestApplication(testApplication));

  it('converges concurrent saves to one owner-scoped reference without copying content', async () => {
    const reference = {
      ownerId: 'saved-owner-a',
      conversationId: id(1),
      responseId: id(2),
      savedAt: new Date('2026-08-13T00:01:00.000Z'),
    };
    await insertResponse(
      reference.ownerId,
      reference.conversationId,
      reference.responseId,
      'Canonical answer',
      new Date('2026-08-13T00:00:00.000Z'),
    );
    const results = await Promise.all([
      repository.save(reference),
      repository.save({ ...reference, savedAt: new Date('2026-08-13T00:02:00.000Z') }),
    ]);
    expect(results[0]?.savedAt).toEqual(results[1]?.savedAt);
    expect(
      await savedDocuments.countDocuments({
        ownerId: reference.ownerId,
        responseId: reference.responseId,
      }),
    ).toBe(1);
    expect(
      (await savedDocuments.findOne({ ownerId: reference.ownerId }).lean().exec()) as unknown,
    ).not.toHaveProperty('content');
  });

  it('lists only canonical owned content in stable savedAt and responseId order', async () => {
    const ownerId = 'saved-owner-page';
    const conversationId = id(10);
    for (const [responseId, content, savedAt] of [
      [id(13), 'third', '2026-08-13T03:00:00.000Z'],
      [id(12), 'second', '2026-08-13T02:00:00.000Z'],
      [id(11), 'first', '2026-08-13T02:00:00.000Z'],
    ] as const) {
      await insertResponse(ownerId, conversationId, responseId, content, new Date(savedAt));
      await repository.save({ ownerId, conversationId, responseId, savedAt: new Date(savedAt) });
    }
    await insertResponse('saved-foreign', id(20), id(21), 'foreign', new Date());
    await repository.save({
      ownerId: 'saved-foreign',
      conversationId: id(20),
      responseId: id(21),
      savedAt: new Date('2026-08-13T04:00:00.000Z'),
    });

    const first = await repository.listOwned(ownerId, null, 2);
    expect(first.items.map(({ content }) => content)).toEqual(['third', 'second']);
    expect(first.nextPosition).not.toBeNull();
    const second = await repository.listOwned(ownerId, first.nextPosition, 2);
    expect(second.items.map(({ content }) => content)).toEqual(['first']);
    expect(
      new Set([...first.items, ...second.items].map(({ responseId }) => responseId)).size,
    ).toBe(3);
  });

  async function insertResponse(
    ownerId: string,
    conversationId: string,
    responseId: string,
    content: string,
    createdAt: Date,
  ): Promise<void> {
    await responses.create({
      _id: responseId,
      ownerId,
      conversationId,
      clientResponseId: `client-${responseId}`,
      sourceMessageId: id(99),
      holdsActiveLease: false,
      status: 'completed',
      content,
      sequence: 3,
      failureCode: null,
      failureDiagnosticCode: null,
      usage: null,
      knowledgeProvenance: null,
      contextProvenance: null,
      pendingContextEvents: [],
      inferenceSelection: null,
      createdAt,
      startedAt: createdAt,
      finishedAt: createdAt,
    });
  }
});

function id(value: number): string {
  return `${value.toString().padStart(8, '0')}-0000-4000-8000-000000000001`;
}
