import type {
  AssistantResponse,
  AssistantResponseFailureDiagnosticCode,
  AssistantResponseKnowledgeProvenance,
  AssistantResponseContextProvenance,
  AssistantResponsePendingContextEvent,
  AssistantResponsePendingContextEventFailureCode,
  AssistantResponseUsage,
} from '../../domain/assistant-response';

export const ASSISTANT_RESPONSE_REPOSITORY = Symbol('ASSISTANT_RESPONSE_REPOSITORY');

export type CreateAssistantResponseResult =
  | { outcome: 'created'; response: AssistantResponse }
  | { outcome: 'existing'; response: AssistantResponse }
  | { outcome: 'conflict' }
  | { outcome: 'active_conflict' };

export interface ActiveAssistantResponseReader {
  findActiveOwnedByConversation(
    conversationId: string,
    ownerId: string,
  ): Promise<AssistantResponse | null>;
}

export interface AssistantResponseRepository {
  create(response: AssistantResponse): Promise<CreateAssistantResponseResult>;
  findOwnedById(responseId: string, ownerId: string): Promise<AssistantResponse | null>;
  listCompletedOwnedByConversation(
    conversationId: string,
    ownerId: string,
    sourceMessageIds: string[],
    asOf?: Date,
  ): Promise<AssistantResponse[]>;
  claimPending(
    responseId: string,
    ownerId: string,
    startedAt: Date,
    knowledgeProvenance: AssistantResponseKnowledgeProvenance | null,
    contextProvenance?: AssistantResponseContextProvenance | null,
    pendingContextEvents?: readonly AssistantResponsePendingContextEvent[],
  ): Promise<AssistantResponse | null>;
  appendDelta(
    responseId: string,
    ownerId: string,
    expectedSequence: number,
    delta: string,
  ): Promise<AssistantResponse | null>;
  complete(
    responseId: string,
    ownerId: string,
    expectedSequence: number,
    finishedAt: Date,
    usage: AssistantResponseUsage,
  ): Promise<AssistantResponse | null>;
  fail(
    responseId: string,
    ownerId: string,
    expectedSequence: number,
    finishedAt: Date,
    diagnosticCode: AssistantResponseFailureDiagnosticCode,
  ): Promise<AssistantResponse | null>;
  cancel(responseId: string, ownerId: string, finishedAt: Date): Promise<AssistantResponse | null>;
  recordPendingContextEventAttempt(
    responseId: string,
    ownerId: string,
    eventId: string,
  ): Promise<AssistantResponse | null>;
  markPendingContextEventApplied(
    responseId: string,
    ownerId: string,
    eventId: string,
    appliedAt: Date,
  ): Promise<AssistantResponse | null>;
  markPendingContextEventFailed(
    responseId: string,
    ownerId: string,
    eventId: string,
    failureCode: AssistantResponsePendingContextEventFailureCode,
  ): Promise<AssistantResponse | null>;
}
