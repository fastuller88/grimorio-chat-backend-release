import { AssistantResponseNotFoundError } from './conversation.errors';
import {
  GetTimelineContextUseCase,
  InvalidTimelineContextCursorError,
} from './get-timeline-context.use-case';
import type {
  ConversationTimelineRepository,
  TimelineItem,
} from './ports/conversation-timeline-repository';

const item = (id: string, minute: number, role: 'user' | 'assistant' = 'user'): TimelineItem => ({
  id,
  conversationId: 'conversation-1',
  role,
  content: id,
  imageAttachment: null,
  status: 'completed',
  saved: false,
  createdAt: new Date(`2026-08-14T10:${String(minute).padStart(2, '0')}:00.000Z`),
});

describe('GetTimelineContextUseCase', () => {
  it('centers a bounded chronological window and fills from the available side', async () => {
    const anchor = item('anchor', 5, 'assistant');
    const timeline = repository(
      anchor,
      [item('old-1', 1), item('old-2', 2)],
      [item('new-1', 6), item('new-2', 7), item('new-3', 8)],
    );
    const result = await new GetTimelineContextUseCase(timeline).execute(
      'conversation-1',
      'anchor',
      'owner-1',
      5,
      null,
    );
    expect(result.items.map(({ id }) => id)).toEqual([
      'old-1',
      'old-2',
      'anchor',
      'new-1',
      'new-2',
    ]);
    expect(result.newerPosition?.id).toBe('new-2');
  });

  it.each([
    ['start', [], [item('new-1', 6), item('new-2', 7)], ['anchor', 'new-1', 'new-2']],
    ['end', [item('old-1', 1), item('old-2', 2)], [], ['old-1', 'old-2', 'anchor']],
  ])('keeps an anchor at the %s of history', async (_edge, older, newer, expected) => {
    const anchor = item('anchor', 5, 'assistant');
    const result = await new GetTimelineContextUseCase(repository(anchor, older, newer)).execute(
      'conversation-1',
      'anchor',
      'owner-1',
      3,
      null,
    );
    expect(result.items.map(({ id }) => id)).toEqual(expected);
  });

  it('continues older and newer pages without returning the anchor again', async () => {
    const anchor = item('anchor', 5, 'assistant');
    const timeline = repository(anchor, [item('old-1', 1)], [item('new-1', 6)]);
    const useCase = new GetTimelineContextUseCase(timeline);
    const older = await useCase.execute('conversation-1', 'anchor', 'owner-1', 2, {
      anchorId: 'anchor',
      direction: 'older',
      position: { createdAt: anchor.createdAt, id: anchor.id },
    });
    const newer = await useCase.execute('conversation-1', 'anchor', 'owner-1', 2, {
      anchorId: 'anchor',
      direction: 'newer',
      position: { createdAt: anchor.createdAt, id: anchor.id },
    });
    expect(older.items.map(({ id }) => id)).toEqual(['old-1']);
    expect(newer.items.map(({ id }) => id)).toEqual(['new-1']);
  });

  it('returns both continuation cursors when the minimum window contains only the anchor', async () => {
    const anchor = item('anchor', 5, 'assistant');
    const result = await new GetTimelineContextUseCase(
      repository(anchor, [item('old-1', 1)], [item('new-1', 6)]),
    ).execute('conversation-1', 'anchor', 'owner-1', 1, null);
    expect(result.items.map(({ id }) => id)).toEqual(['anchor']);
    expect(result.olderPosition).toEqual({ createdAt: anchor.createdAt, id: anchor.id });
    expect(result.newerPosition).toEqual({ createdAt: anchor.createdAt, id: anchor.id });
  });

  it('uses the same not-found result for an unavailable owned anchor', async () => {
    const timeline = repository(null, [], []);
    await expect(
      new GetTimelineContextUseCase(timeline).execute(
        'missing-or-foreign-conversation',
        'missing-or-foreign-response',
        'owner-1',
        20,
        null,
      ),
    ).rejects.toBeInstanceOf(AssistantResponseNotFoundError);
  });

  it('rejects a cursor bound to another anchor', async () => {
    const anchor = item('anchor', 5, 'assistant');
    await expect(
      new GetTimelineContextUseCase(repository(anchor, [], [])).execute(
        'conversation-1',
        'anchor',
        'owner-1',
        20,
        {
          anchorId: 'another-anchor',
          direction: 'older',
          position: { createdAt: anchor.createdAt, id: anchor.id },
        },
      ),
    ).rejects.toBeInstanceOf(InvalidTimelineContextCursorError);
  });
});

function repository(
  anchor: TimelineItem | null,
  older: TimelineItem[],
  newer: TimelineItem[],
): ConversationTimelineRepository {
  return {
    listOwnedTimeline: jest.fn(),
    findOwnedResponseAnchor: jest.fn().mockResolvedValue(anchor),
    listOwnedTimelineRelativeTo: jest
      .fn()
      .mockImplementation((_conversationId, _ownerId, _position, direction: 'older' | 'newer') =>
        Promise.resolve({
          items: direction === 'older' ? older : newer,
          nextPosition: null,
        }),
      ),
  };
}
