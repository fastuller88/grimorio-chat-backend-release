import type { Connection } from 'mongoose';

interface FixtureDatabaseDocument {
  _id: string;
  [key: string]: unknown;
}

export const CONVERSATION_FIXTURE_ID = 'synthetic-conversational-fixture-v1';
export const CONVERSATION_FIXTURE_OWNER_IDS = Object.freeze([
  'user-chet-fixture',
  'user-morgan-fixture',
]);

interface FixtureTurn {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  sourceMessageId?: string;
}

interface FixtureConversation {
  id: string;
  ownerId: string;
  title: string;
  turns: FixtureTurn[];
}

interface FixtureMemory {
  id: string;
  ownerId: string;
  kind: string;
  status: 'confirmed';
  confidence: number;
  content: string;
  sources: Array<{ messageId: string; role: string }>;
}

export interface ConversationFixtureDocument {
  schemaVersion: 1;
  fixtureId: string;
  syntheticOnly: true;
  conversations: FixtureConversation[];
  memories: FixtureMemory[];
}

export interface FixtureCollectionMutationReport {
  created: number;
  updated: number;
  skipped: number;
}

export interface FixtureLoadReport {
  conversations: FixtureCollectionMutationReport;
  messages: FixtureCollectionMutationReport;
  assistantResponses: FixtureCollectionMutationReport;
  memories: FixtureCollectionMutationReport;
}

export interface FixtureCleanupReport {
  conversations: number;
  messages: number;
  assistantResponses: number;
  memories: number;
}

export function assertConversationFixtureEnvironment(
  nodeEnv: string | undefined,
  confirmation: string | undefined,
): void {
  if (nodeEnv === 'production')
    throw new Error('Conversation fixtures are forbidden in production');
  if (nodeEnv !== 'test' && nodeEnv !== 'development') {
    throw new Error('Conversation fixtures require NODE_ENV=test or development');
  }
  if (confirmation !== 'YES') {
    throw new Error('Conversation fixtures require --confirm-synthetic-fixtures YES');
  }
}

export async function loadConversationFixtures(
  connection: Connection,
  fixture: ConversationFixtureDocument,
): Promise<FixtureLoadReport> {
  assertFixtureDocument(fixture);
  const baseTime = Date.parse('2026-01-01T00:00:00.000Z');
  const conversations: FixtureDatabaseDocument[] = [];
  const messages: FixtureDatabaseDocument[] = [];
  const assistantResponses: FixtureDatabaseDocument[] = [];
  const memories: FixtureDatabaseDocument[] = [];
  let turnOffset = 0;

  for (const conversation of fixture.conversations) {
    conversations.push({
      _id: conversation.id,
      ownerId: conversation.ownerId,
      createdAt: new Date(baseTime + turnOffset * 1_000),
      deletedAt: null,
      fixtureId: fixture.fixtureId,
      fixtureTitle: conversation.title,
    });
    for (const turn of conversation.turns) {
      const createdAt = new Date(baseTime + turnOffset * 1_000);
      turnOffset += 1;
      if (turn.role === 'user') {
        messages.push({
          _id: turn.id,
          ownerId: conversation.ownerId,
          conversationId: conversation.id,
          clientMessageId: `fixture-${turn.id}`,
          role: 'user',
          content: turn.content,
          createdAt,
          fixtureId: fixture.fixtureId,
        });
      } else {
        assistantResponses.push({
          _id: turn.id,
          ownerId: conversation.ownerId,
          conversationId: conversation.id,
          clientResponseId: `fixture-${turn.id}`,
          sourceMessageId: requireSourceMessageId(turn),
          status: 'completed',
          content: turn.content,
          sequence: 1,
          failureCode: null,
          failureDiagnosticCode: null,
          usage: null,
          knowledgeProvenance: null,
          contextProvenance: null,
          pendingContextEvents: [],
          createdAt,
          startedAt: createdAt,
          finishedAt: createdAt,
          fixtureId: fixture.fixtureId,
        });
      }
    }
  }

  for (const memory of fixture.memories) {
    const firstSource = memory.sources[0];
    if (firstSource === undefined) throw new Error(`Fixture memory has no source: ${memory.id}`);
    const sourceConversation = fixture.conversations.find((conversation) =>
      conversation.turns.some((turn) => turn.id === firstSource.messageId),
    );
    if (sourceConversation === undefined || sourceConversation.ownerId !== memory.ownerId) {
      throw new Error(`Fixture memory source ownership mismatch: ${memory.id}`);
    }
    memories.push({
      _id: memory.id,
      ownerId: memory.ownerId,
      clientMemoryId: `fixture-${memory.id}`,
      content: memory.content,
      origin: 'user_statement',
      status: memory.status,
      sourceConversationId: sourceConversation.id,
      sourceMessageId: firstSource.messageId,
      revision: 1,
      createdAt: new Date(baseTime + turnOffset * 1_000),
      updatedAt: new Date(baseTime + turnOffset * 1_000),
      deletedAt: null,
      kind: memory.kind,
      confidence: memory.confidence,
      sources: memory.sources,
      fixtureId: fixture.fixtureId,
    });
    turnOffset += 1;
  }

  return {
    conversations: await synchronizeCollection(connection, 'conversations', conversations),
    messages: await synchronizeCollection(connection, 'messages', messages),
    assistantResponses: await synchronizeCollection(
      connection,
      'assistant_responses',
      assistantResponses,
    ),
    memories: await synchronizeCollection(connection, 'memories', memories),
  };
}

export async function cleanConversationFixtures(
  connection: Connection,
): Promise<FixtureCleanupReport> {
  const filter = {
    fixtureId: CONVERSATION_FIXTURE_ID,
    ownerId: { $in: [...CONVERSATION_FIXTURE_OWNER_IDS] },
  };
  const [conversations, messages, assistantResponses, memories] = await Promise.all([
    connection.collection('conversations').deleteMany(filter),
    connection.collection('messages').deleteMany(filter),
    connection.collection('assistant_responses').deleteMany(filter),
    connection.collection('memories').deleteMany(filter),
  ]);
  return {
    conversations: conversations.deletedCount,
    messages: messages.deletedCount,
    assistantResponses: assistantResponses.deletedCount,
    memories: memories.deletedCount,
  };
}

function assertFixtureDocument(fixture: ConversationFixtureDocument): void {
  if (
    fixture.schemaVersion !== 1 ||
    fixture.syntheticOnly !== true ||
    fixture.fixtureId !== CONVERSATION_FIXTURE_ID
  ) {
    throw new Error('Unsupported or non-synthetic conversation fixture');
  }
  if (
    fixture.conversations.some((item) => !CONVERSATION_FIXTURE_OWNER_IDS.includes(item.ownerId))
  ) {
    throw new Error('Conversation fixture contains an unreserved owner');
  }
}

async function synchronizeCollection(
  connection: Connection,
  collectionName: string,
  desiredDocuments: readonly FixtureDatabaseDocument[],
): Promise<FixtureCollectionMutationReport> {
  const collection = connection.collection<FixtureDatabaseDocument>(collectionName);
  const ids = desiredDocuments.map((document) => document._id);
  const existingDocuments = await collection.find({ _id: { $in: ids } }).toArray();
  const existingById = new Map(
    existingDocuments.map((document) => [String(document._id), document]),
  );
  let created = 0;
  let updated = 0;
  let skipped = 0;

  for (const desired of desiredDocuments) {
    const existing = existingById.get(String(desired._id));
    if (
      existing !== undefined &&
      (existing.fixtureId !== CONVERSATION_FIXTURE_ID ||
        !CONVERSATION_FIXTURE_OWNER_IDS.includes(String(existing.ownerId)))
    ) {
      throw new Error(`Fixture id collides with non-fixture data: ${String(desired._id)}`);
    }
    if (existing !== undefined && documentsEqual(existing, desired)) {
      skipped += 1;
      continue;
    }
    await collection.replaceOne({ _id: desired._id }, desired, { upsert: true });
    if (existing === undefined) created += 1;
    else updated += 1;
  }

  return { created, updated, skipped };
}

function documentsEqual(
  existing: FixtureDatabaseDocument,
  desired: FixtureDatabaseDocument,
): boolean {
  return JSON.stringify(normalizeDocument(existing)) === JSON.stringify(normalizeDocument(desired));
}

function normalizeDocument(document: Record<string, unknown>): unknown {
  return Object.fromEntries(
    Object.entries(document)
      .filter(([key]) => key !== '__v')
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([key, value]) => [key, normalizeValue(value)]),
  );
}

function normalizeValue(value: unknown): unknown {
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) return value.map(normalizeValue);
  if (value !== null && typeof value === 'object') {
    return normalizeDocument(value as Record<string, unknown>);
  }
  return value;
}

function requireSourceMessageId(turn: FixtureTurn): string {
  if (turn.sourceMessageId === undefined) {
    throw new Error(`Assistant fixture turn requires source message: ${turn.id}`);
  }
  return turn.sourceMessageId;
}
