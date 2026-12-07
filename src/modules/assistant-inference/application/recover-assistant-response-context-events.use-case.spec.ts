import type { AssistantResponseRepository } from '../../conversations/application/ports/assistant-response-repository';
import type { Clock } from '../../conversations/application/ports/clock';
import type { AssistantResponse } from '../../conversations/domain/assistant-response';
import type { MemoryContextEventApplier } from '../../memory/application/apply-memory-context-event.use-case';
import { RecoverAssistantResponseContextEventsUseCase } from './recover-assistant-response-context-events.use-case';

describe('RecoverAssistantResponseContextEventsUseCase', () => {
  const now = new Date('2026-07-27T10:00:00.000Z');
  const clock: Clock = { now: () => now };

  it('applies a pending event only for a completed owned response', async () => {
    const responses = repository();
    const memories: MemoryContextEventApplier = { apply: jest.fn().mockResolvedValue(applied()) };
    const completed = response();
    jest.mocked(responses.recordPendingContextEventAttempt).mockResolvedValue(
      response({
        pendingContextEvents: [{ ...completed.pendingContextEvents[0]!, attempts: 1 }],
      }),
    );
    jest.mocked(responses.markPendingContextEventApplied).mockResolvedValue(
      response({
        pendingContextEvents: [
          { ...completed.pendingContextEvents[0]!, attempts: 1, status: 'applied', appliedAt: now },
        ],
      }),
    );
    const useCase = new RecoverAssistantResponseContextEventsUseCase(responses, memories, clock);

    const result = await useCase.recover(completed);

    expect(memories.apply).toHaveBeenCalledWith(
      expect.objectContaining({ ownerId: 'owner-a', targetMemoryId: 'memory-a' }),
    );
    expect(responses.markPendingContextEventApplied).toHaveBeenCalledWith(
      'response-a',
      'owner-a',
      'event-a',
      now,
    );
    expect(result.pendingContextEvents[0]).toMatchObject({ status: 'applied', attempts: 1 });
  });

  it.each(['failed', 'cancelled'] as const)(
    'does not apply events from a %s response',
    async (status) => {
      const responses = repository();
      const memories: MemoryContextEventApplier = { apply: jest.fn() };
      const useCase = new RecoverAssistantResponseContextEventsUseCase(responses, memories, clock);

      await useCase.recover(response({ status }));

      expect(memories.apply).not.toHaveBeenCalled();
      expect(responses.recordPendingContextEventAttempt).not.toHaveBeenCalled();
    },
  );

  it('marks deterministic event failures without changing the completed response state', async () => {
    const responses = repository();
    const completed = response();
    const memories: MemoryContextEventApplier = {
      apply: jest.fn().mockResolvedValue({ outcome: 'failed', failureCode: 'target_not_found' }),
    };
    jest.mocked(responses.recordPendingContextEventAttempt).mockResolvedValue(completed);
    jest.mocked(responses.markPendingContextEventFailed).mockResolvedValue(
      response({
        pendingContextEvents: [
          {
            ...completed.pendingContextEvents[0]!,
            attempts: 1,
            status: 'failed',
            failureCode: 'target_not_found',
          },
        ],
      }),
    );
    const useCase = new RecoverAssistantResponseContextEventsUseCase(responses, memories, clock);

    const result = await useCase.recover(completed);

    expect(result).toMatchObject({
      status: 'completed',
      pendingContextEvents: [{ status: 'failed', failureCode: 'target_not_found' }],
    });
  });

  it('leaves an event pending when application infrastructure fails after completion', async () => {
    const responses = repository();
    const completed = response();
    const memories: MemoryContextEventApplier = {
      apply: jest.fn().mockRejectedValue(new Error('dependency unavailable')),
    };
    jest.mocked(responses.recordPendingContextEventAttempt).mockResolvedValue(
      response({
        pendingContextEvents: [{ ...completed.pendingContextEvents[0]!, attempts: 1 }],
      }),
    );
    const useCase = new RecoverAssistantResponseContextEventsUseCase(responses, memories, clock);

    const result = await useCase.recover(completed);

    expect(result.pendingContextEvents[0]).toMatchObject({ status: 'pending', attempts: 1 });
    expect(responses.markPendingContextEventApplied).not.toHaveBeenCalled();
    expect(responses.markPendingContextEventFailed).not.toHaveBeenCalled();
  });

  function applied(): { readonly outcome: 'applied' } {
    return { outcome: 'applied' as const };
  }

  function response(overrides: Partial<AssistantResponse> = {}): AssistantResponse {
    return {
      id: 'response-a',
      ownerId: 'owner-a',
      conversationId: 'conversation-a',
      clientResponseId: 'client-a',
      sourceMessageId: 'message-a',
      status: 'completed',
      content: 'Completed response',
      sequence: 2,
      failureCode: null,
      failureDiagnosticCode: null,
      usage: { model: 'deterministic' },
      knowledgeProvenance: null,
      contextProvenance: null,
      pendingContextEvents: [
        {
          eventId: 'event-a',
          type: 'symbol_confirmed',
          targetMemoryId: 'memory-a',
          payload: {},
          status: 'pending',
          attempts: 0,
          appliedAt: null,
          failureCode: null,
        },
      ],
      createdAt: now,
      startedAt: now,
      finishedAt: now,
      ...overrides,
    };
  }

  function repository(): jest.Mocked<AssistantResponseRepository> {
    return {
      create: jest.fn(),
      findOwnedById: jest.fn(),
      listCompletedOwnedByConversation: jest.fn(),
      claimPending: jest.fn(),
      appendDelta: jest.fn(),
      complete: jest.fn(),
      fail: jest.fn(),
      cancel: jest.fn(),
      recordPendingContextEventAttempt: jest.fn(),
      markPendingContextEventApplied: jest.fn(),
      markPendingContextEventFailed: jest.fn(),
    };
  }
});
