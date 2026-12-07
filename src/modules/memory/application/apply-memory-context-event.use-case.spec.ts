import { ApplyMemoryContextEventUseCase } from './apply-memory-context-event.use-case';
import type { ConfirmMemoryUseCase } from './confirm-memory.use-case';
import type { CorrectMemoryUseCase } from './correct-memory.use-case';
import type { CreateMemoryProposalUseCase } from './create-memory-proposal.use-case';
import type { DeleteMemoryUseCase } from './delete-memory.use-case';
import { MemoryNotFoundError, MemoryVersionConflictError } from './memory.errors';

describe('ApplyMemoryContextEventUseCase', () => {
  const createProposal = { execute: jest.fn() };
  const confirmMemory = { execute: jest.fn() };
  const correctMemory = { execute: jest.fn() };
  const deleteMemory = { execute: jest.fn() };
  const useCase = new ApplyMemoryContextEventUseCase(
    createProposal as unknown as CreateMemoryProposalUseCase,
    confirmMemory as unknown as ConfirmMemoryUseCase,
    correctMemory as unknown as CorrectMemoryUseCase,
    deleteMemory as unknown as DeleteMemoryUseCase,
  );

  beforeEach(() => {
    jest.resetAllMocks();
  });

  it('confirms a symbol through the owned memory use case', async () => {
    confirmMemory.execute.mockResolvedValue({});

    await expect(useCase.apply(event({ type: 'symbol_confirmed' }))).resolves.toEqual({
      outcome: 'applied',
    });

    expect(confirmMemory.execute).toHaveBeenCalledWith('memory-a', 'owner-a');
  });

  it('corrects a symbol with the normalized expected version and content', async () => {
    correctMemory.execute.mockResolvedValue({});

    await expect(
      useCase.apply(
        event({
          type: 'symbol_corrected',
          payload: { expectedVersion: 2, content: 'Corrected symbolic meaning' },
        }),
      ),
    ).resolves.toEqual({ outcome: 'applied' });

    expect(correctMemory.execute).toHaveBeenCalledWith({
      memoryId: 'memory-a',
      ownerId: 'owner-a',
      expectedVersion: 2,
      content: 'Corrected symbolic meaning',
    });
  });

  it('deletes a symbol through the idempotent tombstone use case', async () => {
    deleteMemory.execute.mockResolvedValue(undefined);

    await expect(useCase.apply(event({ type: 'symbol_deleted' }))).resolves.toEqual({
      outcome: 'applied',
    });

    expect(deleteMemory.execute).toHaveBeenCalledWith('memory-a', 'owner-a');
  });

  it('creates a proposed memory with the stable event id as idempotency key', async () => {
    createProposal.execute.mockResolvedValue({});

    await expect(
      useCase.apply(
        event({
          type: 'memory_candidate_created',
          payload: { content: 'A candidate memory', origin: 'model_inference' },
        }),
      ),
    ).resolves.toEqual({ outcome: 'applied' });

    expect(createProposal.execute).toHaveBeenCalledWith({
      ownerId: 'owner-a',
      clientMemoryId: 'event-a',
      content: 'A candidate memory',
      origin: 'model_inference',
      sourceConversationId: 'conversation-a',
      sourceMessageId: 'message-a',
    });
  });

  it('creates and confirms an explicitly saved memory with owner scope', async () => {
    createProposal.execute.mockResolvedValue({
      created: true,
      memory: { id: 'memory-created' },
    });
    confirmMemory.execute.mockResolvedValue({});

    await expect(
      useCase.apply(
        event({
          type: 'memory_confirmed_created',
          payload: { content: 'My birthday is January 29.', origin: 'user_statement' },
        }),
      ),
    ).resolves.toEqual({ outcome: 'applied' });

    expect(createProposal.execute).toHaveBeenCalledWith({
      ownerId: 'owner-a',
      clientMemoryId: 'event-a',
      content: 'My birthday is January 29.',
      origin: 'user_statement',
      sourceConversationId: 'conversation-a',
      sourceMessageId: 'message-a',
    });
    expect(confirmMemory.execute).toHaveBeenCalledWith('memory-created', 'owner-a');
  });

  it('fails closed on malformed correction payload without mutating memory', async () => {
    await expect(
      useCase.apply(event({ type: 'symbol_corrected', payload: { previousVersion: 1 } })),
    ).resolves.toEqual({ outcome: 'failed', failureCode: 'invalid_payload' });

    expect(correctMemory.execute).not.toHaveBeenCalled();
  });

  it('fails an oversized memory payload terminally instead of retrying it as infrastructure', async () => {
    await expect(
      useCase.apply(
        event({
          type: 'memory_candidate_created',
          payload: { content: 'x'.repeat(4_001), origin: 'model_inference' },
        }),
      ),
    ).resolves.toEqual({ outcome: 'failed', failureCode: 'invalid_payload' });

    expect(createProposal.execute).not.toHaveBeenCalled();
  });

  it('normalizes foreign or absent targets without exposing which condition occurred', async () => {
    confirmMemory.execute.mockRejectedValue(new MemoryNotFoundError());

    await expect(useCase.apply(event({ type: 'symbol_confirmed' }))).resolves.toEqual({
      outcome: 'failed',
      failureCode: 'target_not_found',
    });
  });

  it('preserves optimistic conflicts as a terminal event failure', async () => {
    correctMemory.execute.mockRejectedValue(new MemoryVersionConflictError());

    await expect(
      useCase.apply(
        event({
          type: 'symbol_corrected',
          payload: { expectedVersion: 1, content: 'Competing correction' },
        }),
      ),
    ).resolves.toEqual({ outcome: 'failed', failureCode: 'version_conflict' });
  });

  function event(
    overrides: Partial<Parameters<ApplyMemoryContextEventUseCase['apply']>[0]> = {},
  ): Parameters<ApplyMemoryContextEventUseCase['apply']>[0] {
    return {
      eventId: 'event-a',
      type: 'symbol_confirmed',
      ownerId: 'owner-a',
      conversationId: 'conversation-a',
      sourceMessageId: 'message-a',
      targetMemoryId: 'memory-a',
      payload: {},
      ...overrides,
    };
  }
});
