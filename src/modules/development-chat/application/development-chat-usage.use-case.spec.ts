import { DevelopmentChatUsageUseCase } from './development-chat-usage.use-case';

describe('DevelopmentChatUsageUseCase', () => {
  it('reports each request and accumulated standard OpenAI cost', async () => {
    const readRecentOwnedConversationUsage = jest.fn().mockResolvedValue([
      {
        responseId: 'response-1',
        completedAt: new Date('2026-07-19T10:00:00.000Z'),
        usage: {
          model: 'gpt-5.6-luna-2026-07-09',
          inputTokenCount: 1_000,
          outputTokenCount: 500,
          totalTokenCount: 1_500,
        },
      },
      {
        responseId: 'response-2',
        completedAt: new Date('2026-07-19T10:01:00.000Z'),
        usage: {
          model: 'gpt-5.6-luna',
          inputTokenCount: 2_000,
          outputTokenCount: 1_000,
          totalTokenCount: 3_000,
        },
      },
    ]);
    const result = await new DevelopmentChatUsageUseCase(
      { readRecentOwnedConversationUsage },
      'gpt-5.6-luna',
    ).execute('conversation-1', 'owner-a');

    expect(result.items.map((item) => item.estimatedCostUsd)).toEqual([0.004, 0.008]);
    expect(result.totals).toEqual({
      requestCount: 2,
      inputTokenCount: 3_000,
      outputTokenCount: 1_500,
      totalTokenCount: 4_500,
      estimatedCostUsd: 0.012,
      unpricedRequestCount: 0,
    });
    expect(readRecentOwnedConversationUsage).toHaveBeenCalledWith('conversation-1', 'owner-a', 100);
  });

  it('simulates configured OpenAI pricing for deterministic token estimates', async () => {
    const useCase = new DevelopmentChatUsageUseCase(
      {
        readRecentOwnedConversationUsage: jest.fn().mockResolvedValue([
          {
            responseId: 'response-local',
            completedAt: new Date('2026-07-19T10:00:00.000Z'),
            usage: {
              model: 'deterministic-v1',
              inputTokenCount: 10,
              outputTokenCount: 5,
              totalTokenCount: 15,
            },
          },
        ]),
      },
      'gpt-5.6-luna',
    );

    await expect(useCase.execute('conversation-1', 'owner-a')).resolves.toMatchObject({
      items: [
        {
          model: 'deterministic-v1',
          costModel: 'gpt-5.6-luna',
          tokenCountKind: 'estimated',
          estimatedCostUsd: 0.00004,
        },
      ],
      totals: { totalTokenCount: 15, estimatedCostUsd: 0.00004, unpricedRequestCount: 0 },
    });
  });

  it('prices gpt-5-mini and gpt-5-nano rows with the current catalog', async () => {
    const readRecentOwnedConversationUsage = jest.fn().mockResolvedValue([
      {
        responseId: 'response-mini',
        completedAt: new Date('2026-07-19T10:00:00.000Z'),
        usage: {
          model: 'gpt-5-mini',
          inputTokenCount: 1_000,
          outputTokenCount: 500,
          totalTokenCount: 1_500,
        },
      },
      {
        responseId: 'response-nano',
        completedAt: new Date('2026-07-19T10:01:00.000Z'),
        usage: {
          model: 'gpt-5-nano',
          inputTokenCount: 2_000,
          outputTokenCount: 1_000,
          totalTokenCount: 3_000,
        },
      },
    ]);

    await expect(
      new DevelopmentChatUsageUseCase({ readRecentOwnedConversationUsage }, 'gpt-5.6-luna').execute(
        'conversation-1',
        'owner-a',
      ),
    ).resolves.toMatchObject({
      items: [
        {
          model: 'gpt-5-mini',
          costModel: 'gpt-5-mini',
          estimatedCostUsd: 0.00125,
        },
        {
          model: 'gpt-5-nano',
          costModel: 'gpt-5-nano',
          estimatedCostUsd: 0.0005,
        },
      ],
      totals: {
        requestCount: 2,
        inputTokenCount: 3_000,
        outputTokenCount: 1_500,
        totalTokenCount: 4_500,
        estimatedCostUsd: 0.00175,
        unpricedRequestCount: 0,
      },
    });
  });

  it('does not invent a price for an unknown model or a foreign conversation', async () => {
    const readRecentOwnedConversationUsage = jest
      .fn()
      .mockResolvedValueOnce([
        {
          responseId: 'response-unknown',
          completedAt: new Date('2026-07-19T10:00:00.000Z'),
          usage: { model: 'unknown-model', inputTokenCount: 10, outputTokenCount: 5 },
        },
      ])
      .mockResolvedValueOnce(null);
    const useCase = new DevelopmentChatUsageUseCase(
      { readRecentOwnedConversationUsage },
      'gpt-5.6-luna',
    );

    await expect(useCase.execute('conversation-1', 'owner-a')).resolves.toMatchObject({
      items: [{ estimatedCostUsd: null }],
      totals: { estimatedCostUsd: null, unpricedRequestCount: 1 },
    });
    await expect(useCase.execute('foreign-conversation', 'owner-a')).rejects.toThrow(
      'Conversation not found',
    );
  });
});
