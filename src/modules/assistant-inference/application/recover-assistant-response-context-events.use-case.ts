import type { AssistantResponseContextEventRecovery } from '../../conversations/application/assistant-response-context-event-recovery.port';
import type { AssistantResponseRepository } from '../../conversations/application/ports/assistant-response-repository';
import type { Clock } from '../../conversations/application/ports/clock';
import type { AssistantResponse } from '../../conversations/domain/assistant-response';
import type { MemoryContextEventApplier } from '../../memory/application/apply-memory-context-event.use-case';

export class RecoverAssistantResponseContextEventsUseCase implements AssistantResponseContextEventRecovery {
  constructor(
    private readonly responses: AssistantResponseRepository,
    private readonly memories: MemoryContextEventApplier,
    private readonly clock: Clock,
  ) {}

  async recover(response: AssistantResponse): Promise<AssistantResponse> {
    if (response.status !== 'completed') return response;
    let current = response;
    for (const event of response.pendingContextEvents) {
      if (event.status !== 'pending') continue;
      const attempted = await this.responses.recordPendingContextEventAttempt(
        response.id,
        response.ownerId,
        event.eventId,
      );
      if (attempted === null) {
        current = (await this.responses.findOwnedById(response.id, response.ownerId)) ?? current;
        continue;
      }
      current = attempted;
      try {
        const result = await this.memories.apply({
          eventId: event.eventId,
          type: event.type,
          ownerId: response.ownerId,
          conversationId: response.conversationId,
          sourceMessageId: response.sourceMessageId,
          targetMemoryId: event.targetMemoryId,
          payload: event.payload,
        });
        const updated =
          result.outcome === 'applied'
            ? await this.responses.markPendingContextEventApplied(
                response.id,
                response.ownerId,
                event.eventId,
                this.clock.now(),
              )
            : await this.responses.markPendingContextEventFailed(
                response.id,
                response.ownerId,
                event.eventId,
                result.failureCode,
              );
        if (updated !== null) current = updated;
      } catch {
        // Infrastructure failures keep the event pending for the next completed-response recovery.
      }
    }
    return current;
  }
}
