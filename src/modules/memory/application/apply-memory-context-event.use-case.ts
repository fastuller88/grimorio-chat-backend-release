import type { ConfirmMemoryUseCase } from './confirm-memory.use-case';
import type { CorrectMemoryUseCase } from './correct-memory.use-case';
import type { CreateMemoryProposalUseCase } from './create-memory-proposal.use-case';
import type { DeleteMemoryUseCase } from './delete-memory.use-case';
import {
  MemoryIdempotencyConflictError,
  MemoryNotFoundError,
  MemorySourceNotFoundError,
  MemoryVersionConflictError,
} from './memory.errors';
import { MAX_MEMORY_CONTENT_LENGTH } from '../domain/memory';

export const MEMORY_CONTEXT_EVENT_APPLIER = Symbol('MEMORY_CONTEXT_EVENT_APPLIER');

export type MemoryContextEventType =
  | 'memory_candidate_created'
  | 'memory_confirmed_created'
  | 'symbol_confirmed'
  | 'symbol_corrected'
  | 'symbol_deleted';

export type MemoryContextEventFailureCode =
  | 'invalid_payload'
  | 'target_not_found'
  | 'version_conflict'
  | 'idempotency_conflict'
  | 'source_not_found';

export interface MemoryContextEvent {
  readonly eventId: string;
  readonly type: MemoryContextEventType;
  readonly ownerId: string;
  readonly conversationId: string;
  readonly sourceMessageId: string;
  readonly targetMemoryId: string;
  readonly payload: Readonly<Record<string, string | number | boolean | null>>;
}

export type ApplyMemoryContextEventResult =
  | { readonly outcome: 'applied' }
  | { readonly outcome: 'failed'; readonly failureCode: MemoryContextEventFailureCode };

export interface MemoryContextEventApplier {
  apply(event: MemoryContextEvent): Promise<ApplyMemoryContextEventResult>;
}

export class ApplyMemoryContextEventUseCase implements MemoryContextEventApplier {
  constructor(
    private readonly createProposal: CreateMemoryProposalUseCase,
    private readonly confirmMemory: ConfirmMemoryUseCase,
    private readonly correctMemory: CorrectMemoryUseCase,
    private readonly deleteMemory: DeleteMemoryUseCase,
  ) {}

  async apply(event: MemoryContextEvent): Promise<ApplyMemoryContextEventResult> {
    try {
      if (event.type === 'memory_candidate_created' || event.type === 'memory_confirmed_created') {
        const content = memoryContentPayload(event.payload, 'content');
        const origin = event.payload['origin'];
        if (content === null || (origin !== 'user_statement' && origin !== 'model_inference')) {
          return failed('invalid_payload');
        }
        const proposal = await this.createProposal.execute({
          ownerId: event.ownerId,
          clientMemoryId: event.eventId,
          content,
          origin,
          sourceConversationId: event.conversationId,
          sourceMessageId: event.sourceMessageId,
        });
        if (event.type === 'memory_confirmed_created') {
          await this.confirmMemory.execute(proposal.memory.id, event.ownerId);
        }
        return applied();
      }
      if (event.type === 'symbol_confirmed') {
        await this.confirmMemory.execute(event.targetMemoryId, event.ownerId);
        return applied();
      }
      if (event.type === 'symbol_corrected') {
        const content = memoryContentPayload(event.payload, 'content');
        const expectedVersion = integerPayload(event.payload, 'expectedVersion');
        if (content === null || expectedVersion === null || expectedVersion < 1) {
          return failed('invalid_payload');
        }
        await this.correctMemory.execute({
          memoryId: event.targetMemoryId,
          ownerId: event.ownerId,
          expectedVersion,
          content,
        });
        return applied();
      }
      await this.deleteMemory.execute(event.targetMemoryId, event.ownerId);
      return applied();
    } catch (error: unknown) {
      if (error instanceof MemoryNotFoundError) return failed('target_not_found');
      if (error instanceof MemoryVersionConflictError) return failed('version_conflict');
      if (error instanceof MemoryIdempotencyConflictError) return failed('idempotency_conflict');
      if (error instanceof MemorySourceNotFoundError) return failed('source_not_found');
      throw error;
    }
  }
}

function memoryContentPayload(
  payload: Readonly<Record<string, string | number | boolean | null>>,
  key: string,
): string | null {
  const value = payload[key];
  return typeof value === 'string' &&
    value.trim().length > 0 &&
    value.length <= MAX_MEMORY_CONTENT_LENGTH
    ? value
    : null;
}

function integerPayload(
  payload: Readonly<Record<string, string | number | boolean | null>>,
  key: string,
): number | null {
  const value = payload[key];
  return typeof value === 'number' && Number.isSafeInteger(value) ? value : null;
}

function applied(): ApplyMemoryContextEventResult {
  return Object.freeze({ outcome: 'applied' });
}

function failed(failureCode: MemoryContextEventFailureCode): ApplyMemoryContextEventResult {
  return Object.freeze({ outcome: 'failed', failureCode });
}
