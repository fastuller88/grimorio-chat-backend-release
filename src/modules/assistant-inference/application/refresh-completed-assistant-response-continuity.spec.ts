import { RefreshCompletedAssistantResponseContinuity } from './refresh-completed-assistant-response-continuity';

describe('RefreshCompletedAssistantResponseContinuity', () => {
  it('maps the durable completed response to the exact source-bound chapter boundary', async () => {
    const execute = jest.fn().mockResolvedValue(undefined);
    const refresher = new RefreshCompletedAssistantResponseContinuity({
      execute,
    });
    const completedAt = new Date('2026-07-26T12:01:00.000Z');

    await refresher.refreshCompleted({
      ownerId: 'owner-a',
      conversationId: 'conversation-a',
      completedResponseId: 'response-a',
      completedAt,
    });

    expect(execute).toHaveBeenCalledWith({
      ownerId: 'owner-a',
      conversationId: 'conversation-a',
      completedThroughTurnId: 'response-a',
      asOf: completedAt,
    });
  });
});
