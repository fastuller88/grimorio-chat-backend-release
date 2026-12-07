import { MongoDBContainer, type StartedMongoDBContainer } from '@testcontainers/mongodb';
import { createConnection, type Connection } from 'mongoose';

import {
  ensureWebReadinessIndexes,
  inspectWebReadinessIndexes,
  WebReadinessIndexConflictError,
} from '../../src/tooling/web-readiness-indexes';

describe('web readiness production index provisioning', () => {
  let mongodb: StartedMongoDBContainer;
  let connection: Connection;

  beforeAll(async () => {
    mongodb = await new MongoDBContainer('mongo:8.0.12').start();
    connection = createConnection(`${mongodb.getConnectionString()}?directConnection=true`, {
      autoIndex: false,
    });
    await connection.asPromise();
  });

  afterEach(async () => {
    await connection.dropDatabase();
  });

  afterAll(async () => {
    await connection.close();
    await mongodb.stop();
  });

  it('backfills active leases and creates the required indexes with autoIndex disabled', async () => {
    const conversations = connection.collection<RawDocument>('conversations');
    const responses = connection.collection<RawDocument>('assistant_responses');
    await conversations.insertOne({
      _id: 'ordinary-conversation',
      ownerId: 'index-owner',
      isCanonical: false,
      createdAt: new Date('2026-08-04T12:00:00Z'),
      updatedAt: new Date('2026-08-04T12:00:00Z'),
      deletedAt: null,
    });
    await responses.insertMany([
      {
        _id: 'pending-response',
        ownerId: 'index-owner',
        conversationId: 'ordinary-conversation',
        clientResponseId: 'pending-response-client',
        sourceMessageId: 'source-a',
        status: 'pending',
      },
      {
        _id: 'completed-response',
        ownerId: 'index-owner',
        conversationId: 'ordinary-conversation',
        clientResponseId: 'completed-response-client',
        sourceMessageId: 'source-b',
        status: 'completed',
        holdsActiveLease: true,
      },
    ]);
    await expect(inspectWebReadinessIndexes(connection)).resolves.toMatchObject({
      canonicalConflictGroupCount: 0,
      activeResponseConflictGroupCount: 0,
      savedResponseConflictGroupCount: 0,
      activeResponsesNeedingBackfill: 1,
      terminalResponsesHoldingLease: 1,
      canonicalIndexPresent: false,
      activeResponseIndexPresent: false,
      savedResponseUniquenessIndexPresent: false,
      savedResponsePaginationIndexPresent: false,
    });

    await expect(ensureWebReadinessIndexes(connection)).resolves.toEqual({
      canonicalConflictGroupCount: 0,
      activeResponseConflictGroupCount: 0,
      savedResponseConflictGroupCount: 0,
      activeResponsesNeedingBackfill: 0,
      terminalResponsesHoldingLease: 0,
      canonicalIndexPresent: true,
      activeResponseIndexPresent: true,
      temporaryMediaIdempotencyIndexPresent: true,
      temporaryMediaExpiryIndexPresent: true,
      imageAttachmentIdempotencyIndexPresent: true,
      imageAttachmentConversationIndexPresent: true,
      savedResponseUniquenessIndexPresent: true,
      savedResponsePaginationIndexPresent: true,
    });
    await expect(responses.findOne({ _id: 'pending-response' })).resolves.toMatchObject({
      holdsActiveLease: true,
    });
    await expect(responses.findOne({ _id: 'completed-response' })).resolves.not.toHaveProperty(
      'holdsActiveLease',
    );
    await expect(ensureWebReadinessIndexes(connection)).resolves.toMatchObject({
      canonicalIndexPresent: true,
      activeResponseIndexPresent: true,
    });
  });

  it('fails without mutating when existing records violate either uniqueness rule', async () => {
    const conversations = connection.collection<RawDocument>('conversations');
    const responses = connection.collection<RawDocument>('assistant_responses');
    const savedResponses = connection.collection<RawDocument>('saved_responses');
    await conversations.insertMany([
      {
        _id: 'canonical-a',
        ownerId: 'conflicting-owner',
        isCanonical: true,
        deletedAt: null,
      },
      {
        _id: 'canonical-b',
        ownerId: 'conflicting-owner',
        isCanonical: true,
        deletedAt: null,
      },
    ]);
    await responses.insertMany([
      {
        _id: 'active-a',
        ownerId: 'conflicting-owner',
        conversationId: 'canonical-a',
        status: 'pending',
      },
      {
        _id: 'active-b',
        ownerId: 'conflicting-owner',
        conversationId: 'canonical-a',
        status: 'in_progress',
      },
    ]);
    await savedResponses.insertMany([
      {
        _id: 'saved-a',
        ownerId: 'conflicting-owner',
        responseId: 'saved-response',
        conversationId: 'canonical-a',
        savedAt: new Date(),
      },
      {
        _id: 'saved-b',
        ownerId: 'conflicting-owner',
        responseId: 'saved-response',
        conversationId: 'canonical-a',
        savedAt: new Date(),
      },
    ]);

    const error = await ensureWebReadinessIndexes(connection).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(WebReadinessIndexConflictError);
    expect((error as WebReadinessIndexConflictError).report).toMatchObject({
      canonicalConflictGroupCount: 1,
      activeResponseConflictGroupCount: 1,
      savedResponseConflictGroupCount: 1,
      activeResponsesNeedingBackfill: 2,
      canonicalIndexPresent: false,
      activeResponseIndexPresent: false,
    });
    await expect(responses.countDocuments({ holdsActiveLease: true })).resolves.toBe(0);
  });
});

interface RawDocument {
  _id: string;
  [key: string]: unknown;
}
