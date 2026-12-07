import type { AssistantResponsePendingContextEvent } from '../../conversations/domain/assistant-response';
import { MAX_MEMORY_CONTENT_LENGTH } from '../../memory/domain/memory';
import type {
  OstarContextPlan,
  OstarPendingContextEvent,
  OstarPreparedContextRecord,
} from '../../inference/application/ostar/ostar-context-contracts';

export class InvalidOstarPendingContextEventError extends Error {
  constructor() {
    super('O* pending context event is inconsistent with the prepared plan');
    this.name = 'InvalidOstarPendingContextEventError';
  }
}

export function createAssistantResponsePendingContextEvents(
  plan: OstarContextPlan,
  input: {
    readonly ownerId: string;
    readonly conversationId: string;
    readonly sourceMessageId: string;
  },
): readonly AssistantResponsePendingContextEvent[] {
  const selectedById = new Map(selectedRecords(plan).map((record) => [record.id, record]));
  if (new Set(plan.pendingEvents.map((event) => event.id)).size !== plan.pendingEvents.length) {
    throw new InvalidOstarPendingContextEventError();
  }
  return Object.freeze(
    plan.pendingEvents.map((event) => normalizeEvent(event, selectedById, plan, input)),
  );
}

function normalizeEvent(
  event: OstarPendingContextEvent,
  selectedById: ReadonlyMap<string, OstarPreparedContextRecord>,
  plan: OstarContextPlan,
  input: {
    readonly ownerId: string;
    readonly conversationId: string;
    readonly sourceMessageId: string;
  },
): AssistantResponsePendingContextEvent {
  if (
    event.ownerId !== input.ownerId ||
    event.relationshipId !== input.conversationId ||
    event.sourceTurnId !== input.sourceMessageId ||
    event.sourceTurnId !== plan.currentMessage.turnId ||
    event.applyAfter !== 'response_completed'
  ) {
    throw new InvalidOstarPendingContextEventError();
  }
  const target = selectedById.get(event.targetRecordId);
  if (
    event.type !== 'memory_candidate_created' &&
    event.type !== 'memory_confirmed_created' &&
    target === undefined
  ) {
    throw new InvalidOstarPendingContextEventError();
  }
  return Object.freeze({
    eventId: event.id,
    type: event.type,
    targetMemoryId: event.targetRecordId,
    payload: normalizedPayload(event, target),
    status: 'pending',
    attempts: 0,
    appliedAt: null,
    failureCode: null,
  });
}

function normalizedPayload(
  event: OstarPendingContextEvent,
  target: OstarPreparedContextRecord | undefined,
): Readonly<Record<string, string | number | boolean | null>> {
  if (event.type === 'symbol_corrected') {
    const expectedVersion =
      integerValue(event.payload['expectedVersion']) ??
      integerValue(event.payload['previousVersion']) ??
      target?.version;
    const content = normalizedContent(event.payload, target);
    if (expectedVersion === undefined || content === undefined) {
      throw new InvalidOstarPendingContextEventError();
    }
    return Object.freeze({ expectedVersion, content });
  }
  if (event.type === 'memory_candidate_created' || event.type === 'memory_confirmed_created') {
    const content = normalizedContent(event.payload, target);
    const origin = event.payload['origin'];
    if (content === undefined || (origin !== 'user_statement' && origin !== 'model_inference')) {
      throw new InvalidOstarPendingContextEventError();
    }
    return Object.freeze({ content, origin });
  }
  return Object.freeze({});
}

function normalizedContent(
  payload: Readonly<Record<string, string | number | boolean | null>>,
  target: OstarPreparedContextRecord | undefined,
): string | undefined {
  return Object.prototype.hasOwnProperty.call(payload, 'content')
    ? stringValue(payload['content'])
    : stringValue(target?.content);
}

function selectedRecords(plan: OstarContextPlan): readonly OstarPreparedContextRecord[] {
  return Object.freeze([
    ...plan.activeState,
    ...plan.memories,
    ...plan.relationalPacts,
    ...plan.sharedWorldPalette.anchors,
    ...plan.documents,
    ...plan.references,
  ]);
}

function integerValue(value: string | number | boolean | null | undefined): number | undefined {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 1 ? value : undefined;
}

function stringValue(value: string | number | boolean | null | undefined): string | undefined {
  return typeof value === 'string' &&
    value.trim().length > 0 &&
    value.length <= MAX_MEMORY_CONTENT_LENGTH
    ? value
    : undefined;
}
