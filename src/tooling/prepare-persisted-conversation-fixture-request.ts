import type { Connection } from 'mongoose';

import {
  type PersonalMemoryCandidateInput,
  prepareHumanApprovedConversationRequest,
} from '../modules/inference/application/prepare-human-approved-conversation-request';
import type { PreparedHumanApprovedConversationRequest } from '../modules/inference/application/prepared-human-approved-conversation-request';
import { CONVERSATION_FIXTURE_ID } from './conversation-fixtures';

interface FixtureRecord {
  _id: string;
  ownerId: string;
  fixtureId: string;
  [key: string]: unknown;
}

export interface PreparePersistedConversationFixtureRequestInput {
  readonly ownerId: string;
  readonly currentUserMessage: string;
  readonly currentSourceMessageId?: string;
  readonly historyConversationId?: string;
  readonly grimorio?: {
    readonly releaseVersion: string;
    readonly chunks: readonly {
      readonly headingPath: readonly string[];
      readonly content: string;
    }[];
  };
}

export async function preparePersistedConversationFixtureRequest(
  connection: Connection,
  input: PreparePersistedConversationFixtureRequestInput,
): Promise<PreparedHumanApprovedConversationRequest> {
  const [history, memories] = await Promise.all([
    readOwnedFixtureHistory(connection, input.historyConversationId, input.ownerId),
    readFixtureMemoryCandidates(connection, input.currentUserMessage),
  ]);
  return prepareHumanApprovedConversationRequest({
    ownerId: input.ownerId,
    currentUserMessage: input.currentUserMessage,
    ...(input.currentSourceMessageId === undefined
      ? {}
      : { currentSourceMessageId: input.currentSourceMessageId }),
    history,
    memories,
    ...(input.grimorio === undefined ? {} : { grimorio: input.grimorio }),
  });
}

async function readOwnedFixtureHistory(
  connection: Connection,
  conversationId: string | undefined,
  ownerId: string,
): Promise<Array<{ role: 'user' | 'assistant'; content: string; sourceMessageId: string }>> {
  if (conversationId === undefined) return [];
  const conversation = await connection.collection<FixtureRecord>('conversations').findOne({
    _id: conversationId,
    ownerId,
    fixtureId: CONVERSATION_FIXTURE_ID,
    deletedAt: null,
  });
  if (conversation === null) return [];
  const [messages, responses] = await Promise.all([
    connection
      .collection<FixtureRecord>('messages')
      .find({ conversationId, ownerId, fixtureId: CONVERSATION_FIXTURE_ID })
      .toArray(),
    connection
      .collection<FixtureRecord>('assistant_responses')
      .find({
        conversationId,
        ownerId,
        fixtureId: CONVERSATION_FIXTURE_ID,
        status: 'completed',
      })
      .toArray(),
  ]);
  return [...messages, ...responses]
    .sort((left, right) => asDate(left.createdAt).getTime() - asDate(right.createdAt).getTime())
    .map((record) => ({
      role: record.role === 'user' ? ('user' as const) : ('assistant' as const),
      content: asRequiredString(record.content, `${record._id}.content`),
      sourceMessageId: record._id,
    }));
}

async function readFixtureMemoryCandidates(
  connection: Connection,
  currentUserMessage: string,
): Promise<PersonalMemoryCandidateInput[]> {
  const memories = await connection
    .collection<FixtureRecord>('memories')
    .find({ fixtureId: CONVERSATION_FIXTURE_ID })
    .sort({ createdAt: 1, _id: 1 })
    .toArray();
  const sourceIds = memories.flatMap((memory) => readSourceIds(memory));
  const [sourceMessages, sourceResponses] = await Promise.all([
    connection
      .collection<FixtureRecord>('messages')
      .find({ _id: { $in: sourceIds }, fixtureId: CONVERSATION_FIXTURE_ID })
      .toArray(),
    connection
      .collection<FixtureRecord>('assistant_responses')
      .find({ _id: { $in: sourceIds }, fixtureId: CONVERSATION_FIXTURE_ID })
      .toArray(),
  ]);
  const sourceContent = new Map(
    [...sourceMessages, ...sourceResponses].map((source) => [
      source._id,
      typeof source.content === 'string' ? source.content : '',
    ]),
  );
  const currentTerms = meaningfulTerms(currentUserMessage);
  return memories.map((memory) => {
    const deleted = memory.deletedAt instanceof Date;
    const content = typeof memory.content === 'string' ? memory.content : '';
    const evidence = [
      content,
      ...readSourceIds(memory).map((id) => sourceContent.get(id) ?? ''),
    ].join(' ');
    return {
      id: memory._id,
      ownerId: memory.ownerId,
      kind: deleted ? 'unconfirmed_inference' : asMemoryKind(memory.kind),
      content,
      status: deleted ? 'deleted' : asMemoryStatus(memory.status),
      confidence: typeof memory.confidence === 'number' ? memory.confidence : 1,
      sourceMessageIds: readSourceIds(memory),
      version: typeof memory.revision === 'number' ? memory.revision : 1,
      materiallyRelevant: hasMeaningfulOverlap(currentTerms, meaningfulTerms(evidence)),
    };
  });
}

function readSourceIds(memory: FixtureRecord): string[] {
  if (!Array.isArray(memory.sources)) return [];
  const sources: unknown[] = memory.sources;
  return sources.flatMap((source: unknown) => {
    if (
      typeof source === 'object' &&
      source !== null &&
      'messageId' in source &&
      typeof source.messageId === 'string'
    ) {
      return [source.messageId];
    }
    return [];
  });
}

const STOP_WORDS = new Set([
  'aquel',
  'algo',
  'como',
  'con',
  'cuando',
  'decision',
  'desde',
  'donde',
  'ella',
  'ellos',
  'entre',
  'esta',
  'este',
  'esto',
  'forma',
  'hacer',
  'otra',
  'parte',
  'para',
  'pero',
  'perfecto',
  'porque',
  'puede',
  'quede',
  'quien',
  'quiero',
  'siento',
  'solo',
  'tambien',
  'tengo',
  'tiene',
  'user',
  'usuario',
  'veces',
  'vida',
  'vivir',
]);

function meaningfulTerms(value: string): ReadonlySet<string> {
  return new Set(
    value
      .normalize('NFKD')
      .replace(/\p{Diacritic}/gu, '')
      .toLocaleLowerCase('es')
      .split(/[^a-z0-9]+/u)
      .map((term) => stem(term))
      .filter((term) => term.length >= 4 && !STOP_WORDS.has(term)),
  );
}

function stem(term: string): string {
  if (term.length > 6 && term.endsWith('es')) return term.slice(0, -2);
  if (term.length > 5 && term.endsWith('s')) return term.slice(0, -1);
  return term;
}

function hasMeaningfulOverlap(left: ReadonlySet<string>, right: ReadonlySet<string>): boolean {
  for (const term of left) if (right.has(term)) return true;
  return false;
}

function asMemoryKind(value: unknown): PersonalMemoryCandidateInput['kind'] {
  if (
    value === 'confirmed_fact' ||
    value === 'confirmed_preference' ||
    value === 'episodic' ||
    value === 'symbolic' ||
    value === 'unconfirmed_inference'
  ) {
    return value;
  }
  throw new Error('Fixture memory has unsupported kind');
}

function asMemoryStatus(value: unknown): PersonalMemoryCandidateInput['status'] {
  if (value === 'confirmed' || value === 'corrected' || value === 'stale') return value;
  if (value === 'proposed' || value === 'candidate') return 'candidate';
  throw new Error('Fixture memory has unsupported status');
}

function asDate(value: unknown): Date {
  if (value instanceof Date) return value;
  throw new Error('Fixture history record has invalid createdAt');
}

function asRequiredString(value: unknown, label: string): string {
  if (typeof value !== 'string' || value.trim().length === 0)
    throw new Error(`${label} is invalid`);
  return value;
}
