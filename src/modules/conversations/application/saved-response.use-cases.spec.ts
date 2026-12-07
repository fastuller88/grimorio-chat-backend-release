import type { AssistantResponse } from '../domain/assistant-response';
import type { SavedResponse } from '../domain/saved-response';
import {
  AssistantResponseNotCompletedError,
  AssistantResponseNotFoundError,
} from './conversation.errors';
import type { AssistantResponseRepository } from './ports/assistant-response-repository';
import type { SavedResponseRepository } from './ports/saved-response-repository';
import { SaveAssistantResponseUseCase } from './save-assistant-response.use-case';
import { UnsaveAssistantResponseUseCase } from './unsave-assistant-response.use-case';

const ownerId = 'owner-a';
const conversationId = '10000000-0000-4000-8000-000000000001';
const responseId = '20000000-0000-4000-8000-000000000001';
const savedAt = new Date('2026-08-13T00:01:00.000Z');

describe('saved response use cases', () => {
  it('saves a completed textual owned response idempotently', async () => {
    const response = assistantResponse();
    const saved = savedRepository();
    saved.save.mockImplementation((reference) => Promise.resolve(reference));
    const useCase = new SaveAssistantResponseUseCase(responseRepository(response), saved, {
      now: () => savedAt,
    });

    await expect(useCase.execute(ownerId, conversationId, responseId)).resolves.toEqual({
      responseId,
      conversationId,
      saved: true,
      savedAt,
    });
    await expect(useCase.execute(ownerId, conversationId, responseId)).resolves.toEqual({
      responseId,
      conversationId,
      saved: true,
      savedAt,
    });
    expect(saved.save).toHaveBeenCalledTimes(2);
  });

  it.each(['pending', 'in_progress', 'failed', 'cancelled'] as const)(
    'rejects a %s response',
    async (status) => {
      const useCase = new SaveAssistantResponseUseCase(
        responseRepository(assistantResponse({ status })),
        savedRepository(),
        { now: () => savedAt },
      );
      await expect(useCase.execute(ownerId, conversationId, responseId)).rejects.toBeInstanceOf(
        AssistantResponseNotCompletedError,
      );
    },
  );

  it('does not reveal an absent, foreign, or different-conversation response', async () => {
    const saved = savedRepository();
    await expect(
      new SaveAssistantResponseUseCase(responseRepository(null), saved, {
        now: () => savedAt,
      }).execute(ownerId, conversationId, responseId),
    ).rejects.toBeInstanceOf(AssistantResponseNotFoundError);
    await expect(
      new SaveAssistantResponseUseCase(
        responseRepository(assistantResponse({ conversationId: 'other' })),
        saved,
        { now: () => savedAt },
      ).execute(ownerId, conversationId, responseId),
    ).rejects.toBeInstanceOf(AssistantResponseNotFoundError);
    expect(saved.save).not.toHaveBeenCalled();
  });

  it('removes a saved reference idempotently after owner validation', async () => {
    const saved = savedRepository();
    const useCase = new UnsaveAssistantResponseUseCase(
      responseRepository(assistantResponse()),
      saved,
    );
    await expect(useCase.execute(ownerId, conversationId, responseId)).resolves.toEqual({
      responseId,
      conversationId,
      saved: false,
      savedAt: null,
    });
    await expect(useCase.execute(ownerId, conversationId, responseId)).resolves.toEqual({
      responseId,
      conversationId,
      saved: false,
      savedAt: null,
    });
    expect(saved.removeOwned).toHaveBeenCalledTimes(2);
  });
});

function assistantResponse(overrides: Partial<AssistantResponse> = {}): AssistantResponse {
  return {
    id: responseId,
    ownerId,
    conversationId,
    clientResponseId: 'client-response',
    sourceMessageId: '30000000-0000-4000-8000-000000000001',
    status: 'completed',
    content: 'Canonical content',
    sequence: 3,
    failureCode: null,
    failureDiagnosticCode: null,
    usage: null,
    knowledgeProvenance: null,
    contextProvenance: null,
    pendingContextEvents: [],
    createdAt: new Date('2026-08-13T00:00:00.000Z'),
    startedAt: new Date('2026-08-13T00:00:10.000Z'),
    finishedAt: new Date('2026-08-13T00:00:30.000Z'),
    ...overrides,
  };
}

function responseRepository(response: AssistantResponse | null): AssistantResponseRepository {
  return {
    findOwnedById: jest.fn().mockResolvedValue(response),
  } as unknown as AssistantResponseRepository;
}

function savedRepository(): SavedResponseRepository & {
  save: jest.Mock<Promise<SavedResponse>, [SavedResponse]>;
  removeOwned: jest.Mock;
} {
  return {
    save: jest.fn(),
    removeOwned: jest.fn().mockResolvedValue(undefined),
    isOwnedSaved: jest.fn(),
    listOwned: jest.fn(),
  };
}
