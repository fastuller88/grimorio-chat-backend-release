import type {
  AppendContinuityChapterResult,
  ContinuityChapterRecord,
  ContinuityChapterStorePort,
} from '../../conversations/application/continuity-chapter-store.port';
import type { OwnedConversationHistoryTurn } from '../../conversations/application/owned-conversation-history-reader';
import {
  CONTINUITY_CHAPTER_INSTRUCTION,
  type ContinuityChapterGeneratorPort,
} from '../../inference/application/continuity-chapter-generator.port';
import {
  ContinuityChapterSourceUnavailableError,
  CreateContinuityChapterUseCase,
  selectCompletedExchange,
} from './create-continuity-chapter.use-case';
import {
  CONTINUITY_PORTRAIT_MAX_CHAPTERS,
  PrepareContinuityPortraitUseCase,
} from './prepare-continuity-portrait.use-case';

const OWNER_ID = 'owner-a';
const GRIMORIO_ID = 'grimorio-a';
const CONVERSATION_ID = 'conversation-a';
const AS_OF = new Date('2026-08-04T12:10:00.000Z');
const GENERATED_AT = new Date('2026-08-04T12:06:00.000Z');

describe('CreateContinuityChapterUseCase', () => {
  const history = [
    turn('user-1', 'source-1', 'user', 'Un asunto anterior.', '12:00'),
    turn('assistant-1', 'source-1', 'assistant', 'Una respuesta anterior.', '12:01'),
    turn('user-2', 'source-2', 'user', 'Lila sigue perdida.', '12:02'),
    turn('assistant-2', 'source-2', 'assistant', 'La búsqueda continúa.', '12:03'),
  ] as const;

  it('creates one source-bound chapter from only the exact completed exchange', async () => {
    const store = inMemoryStore();
    let capturedGeneratorInput: unknown;
    const generate = jest.fn((input: unknown) => {
      capturedGeneratorInput = input;
      return Promise.resolve(generatedChapter());
    });
    const useCase = createUseCase({ store, history, generate });

    const result = await useCase.execute({
      ownerId: OWNER_ID,
      conversationId: CONVERSATION_ID,
      completedThroughTurnId: 'assistant-2',
      asOf: AS_OF,
    });

    expect(result.outcome).toBe('created');
    if (result.outcome !== 'created') throw new Error('Expected a retained chapter');
    expect(result.chapter.source).toEqual(
      expect.objectContaining({
        conversationId: CONVERSATION_ID,
        firstTurnId: 'user-2',
        lastTurnId: 'assistant-2',
        turnCount: 2,
      }),
    );
    expect(result.chapter.source.fingerprint).toMatch(/^[a-f0-9]{64}$/u);
    expect(generate).toHaveBeenCalledWith({
      turns: [
        {
          label: 't1',
          role: 'user',
          content: 'Lila sigue perdida.',
          createdAt: '2026-08-04T12:02:00.000Z',
        },
        {
          label: 't2',
          role: 'assistant',
          content: 'La búsqueda continúa.',
          createdAt: '2026-08-04T12:03:00.000Z',
        },
      ],
    });
    const providerInput = JSON.stringify(capturedGeneratorInput);
    for (const identifier of [OWNER_ID, GRIMORIO_ID, CONVERSATION_ID, 'user-2', 'assistant-2']) {
      expect(providerInput).not.toContain(identifier);
    }
    expect(providerInput).not.toContain('previousNote');
  });

  it('converges an identical retry before generation', async () => {
    const store = inMemoryStore();
    const generate = jest.fn().mockResolvedValue(generatedChapter());
    const useCase = createUseCase({ store, history, generate });
    const input = {
      ownerId: OWNER_ID,
      conversationId: CONVERSATION_ID,
      completedThroughTurnId: 'assistant-2',
      asOf: AS_OF,
    } as const;

    const created = await useCase.execute(input);
    const unchanged = await useCase.execute(input);

    expect(created.outcome).toBe('created');
    if (created.outcome !== 'created') throw new Error('Expected a retained chapter');
    expect(unchanged).toEqual({ outcome: 'unchanged', chapter: created.chapter });
    expect(generate).toHaveBeenCalledTimes(1);
  });

  it('rejects a foreign record returned by the store during idempotency lookup', async () => {
    const store = inMemoryStore();
    jest.spyOn(store, 'readOwnedSource').mockResolvedValue({
      ...chapter('e'.repeat(64), 'Contenido ajeno.', '12:03'),
      ownerId: 'foreign-owner',
    });
    const generate = jest.fn();
    const useCase = createUseCase({ store, history, generate });

    await expect(
      useCase.execute({
        ownerId: OWNER_ID,
        conversationId: CONVERSATION_ID,
        completedThroughTurnId: 'assistant-2',
        asOf: AS_OF,
      }),
    ).rejects.toThrow('Continuity chapter store returned a foreign record');
    expect(generate).not.toHaveBeenCalled();
  });

  it('fails closed before history, generation, or persistence for a foreign conversation', async () => {
    const readOwnedConversationHistory = jest.fn();
    const store = inMemoryStore();
    const appendOwned = jest.spyOn(store, 'appendOwned');
    const generate = jest.fn();
    const useCase = new CreateContinuityChapterUseCase(
      {
        resolveDefaultOwnerScope: jest.fn(),
        resolveOwnedConversationScope: jest.fn().mockResolvedValue(null),
      },
      {
        listOwnedConversations: jest.fn(),
        readOwnedConversationHistory,
        readOwnedPreviousConversationHistory: jest.fn(),
      },
      store,
      { generate },
      { now: () => GENERATED_AT },
    );

    await expect(
      useCase.execute({
        ownerId: 'foreign-owner',
        conversationId: CONVERSATION_ID,
        completedThroughTurnId: 'assistant-2',
        asOf: AS_OF,
      }),
    ).rejects.toBeInstanceOf(ContinuityChapterSourceUnavailableError);
    expect(readOwnedConversationHistory).not.toHaveBeenCalled();
    expect(generate).not.toHaveBeenCalled();
    expect(appendOwned).not.toHaveBeenCalled();
  });

  it('rejects oversized or substituted generation before persistence', async () => {
    const store = inMemoryStore();
    const appendOwned = jest.spyOn(store, 'appendOwned');
    const useCase = createUseCase({
      store,
      history,
      generate: jest.fn().mockResolvedValue({
        ...generatedChapter(),
        content: 'x'.repeat(321),
        model: 'gpt-5.4-nano',
      }),
    });

    await expect(
      useCase.execute({
        ownerId: OWNER_ID,
        conversationId: CONVERSATION_ID,
        completedThroughTurnId: 'assistant-2',
        asOf: AS_OF,
      }),
    ).rejects.toThrow('Continuity chapter generation is invalid');
    expect(appendOwned).not.toHaveBeenCalled();
  });

  it('rejects orphan, future, and incomplete source exchanges', () => {
    expect(() => selectCompletedExchange(history, 'user-2', AS_OF)).toThrow(
      ContinuityChapterSourceUnavailableError,
    );
    expect(() =>
      selectCompletedExchange(
        [turn('assistant-only', 'source-only', 'assistant', 'Sin usuario.', '12:03')],
        'assistant-only',
        AS_OF,
      ),
    ).toThrow(ContinuityChapterSourceUnavailableError);
    expect(() =>
      selectCompletedExchange(
        [
          turn('user-future', 'source-future', 'user', 'Ahora.', '12:04'),
          turn('assistant-future', 'source-future', 'assistant', 'Después.', '12:11'),
        ],
        'assistant-future',
        AS_OF,
      ),
    ).toThrow(ContinuityChapterSourceUnavailableError);
  });
});

describe('PrepareContinuityPortraitUseCase', () => {
  it('assembles whole source-bound chapters chronologically without another generated summary', async () => {
    const store = inMemoryStore();
    const older = chapter('a'.repeat(64), 'Primero contó que Lila se perdió.', '12:01');
    const correction = chapter(
      'b'.repeat(64),
      'Después corrigió que Lila ya había regresado.',
      '12:03',
    );
    await store.appendOwned(older);
    await store.appendOwned(correction);
    const listOwnedRecent = jest.spyOn(store, 'listOwnedRecent');
    const useCase = new PrepareContinuityPortraitUseCase(store);

    const result = await useCase.execute({
      ownerId: OWNER_ID,
      grimorioId: GRIMORIO_ID,
      asOf: AS_OF,
    });

    expect(result).toEqual({
      context: {
        kind: 'continuity_note',
        authority: 'application_context',
        trust: 'lossy_non_authoritative',
        asOf: '2026-08-04T12:03:00.000Z',
        content:
          'Primero contó que Lila se perdió.\n\nDespués corrigió que Lila ya había regresado.',
      },
      sourceFingerprints: ['a'.repeat(64), 'b'.repeat(64)],
    });
    expect(listOwnedRecent).toHaveBeenCalledWith({
      ownerId: OWNER_ID,
      grimorioId: GRIMORIO_ID,
      asOf: AS_OF,
      limit: CONTINUITY_PORTRAIT_MAX_CHAPTERS,
    });
  });

  it('selects only whole chapters under the portrait budget', async () => {
    const store = inMemoryStore();
    for (let index = 0; index < 6; index += 1) {
      await store.appendOwned(
        chapter(String(index).repeat(64), `${index}`.repeat(300), `12:0${index}`),
      );
    }

    const result = await new PrepareContinuityPortraitUseCase(store).execute({
      ownerId: OWNER_ID,
      grimorioId: GRIMORIO_ID,
      asOf: AS_OF,
    });

    expect(result?.context.content.length).toBeLessThanOrEqual(1_200);
    expect(result?.context.content.split('\n\n')).toHaveLength(3);
    expect(result?.context.content).toContain('5'.repeat(300));
    expect(result?.context.content).not.toContain('2'.repeat(300));
  });

  it('returns no portrait when no chapter is available', async () => {
    await expect(
      new PrepareContinuityPortraitUseCase(inMemoryStore()).execute({
        ownerId: OWNER_ID,
        grimorioId: GRIMORIO_ID,
        asOf: AS_OF,
      }),
    ).resolves.toBeUndefined();
  });

  it('rejects a foreign or future chapter returned by the store', async () => {
    const store = inMemoryStore();
    jest
      .spyOn(store, 'listOwnedRecent')
      .mockResolvedValue([
        { ...chapter('f'.repeat(64), 'Contenido ajeno.', '12:03'), ownerId: 'foreign-owner' },
      ]);

    await expect(
      new PrepareContinuityPortraitUseCase(store).execute({
        ownerId: OWNER_ID,
        grimorioId: GRIMORIO_ID,
        asOf: AS_OF,
      }),
    ).rejects.toThrow('Continuity chapter store returned an unavailable record');
  });
});

function createUseCase(input: {
  store: ContinuityChapterStorePort;
  history: readonly OwnedConversationHistoryTurn[];
  generate: jest.Mock;
}): CreateContinuityChapterUseCase {
  return new CreateContinuityChapterUseCase(
    {
      resolveDefaultOwnerScope: jest.fn(),
      resolveOwnedConversationScope: jest
        .fn()
        .mockResolvedValue({ ownerId: OWNER_ID, grimorioId: GRIMORIO_ID }),
    },
    {
      listOwnedConversations: jest.fn(),
      readOwnedConversationHistory: jest.fn().mockResolvedValue([...input.history]),
      readOwnedPreviousConversationHistory: jest.fn(),
    },
    input.store,
    { generate: input.generate },
    { now: () => GENERATED_AT },
  );
}

function inMemoryStore(): ContinuityChapterStorePort {
  const records: ContinuityChapterRecord[] = [];
  return {
    readOwnedSource: ({ ownerId, grimorioId, sourceFingerprint }) =>
      Promise.resolve(
        records.find(
          (record) =>
            record.ownerId === ownerId &&
            record.grimorioId === grimorioId &&
            record.source.fingerprint === sourceFingerprint,
        ) ?? null,
      ),
    appendOwned: (input): Promise<AppendContinuityChapterResult> => {
      const existing = records.find(
        (record) =>
          record.ownerId === input.ownerId &&
          record.grimorioId === input.grimorioId &&
          record.source.fingerprint === input.source.fingerprint,
      );
      if (existing !== undefined) {
        return Promise.resolve({ outcome: 'unchanged', chapter: existing });
      }
      records.push(input);
      return Promise.resolve({ outcome: 'created', chapter: input });
    },
    listOwnedRecent: ({ ownerId, grimorioId, asOf, limit }) =>
      Promise.resolve(
        records
          .filter(
            (record) =>
              record.ownerId === ownerId &&
              record.grimorioId === grimorioId &&
              record.source.through <= asOf &&
              record.generatedAt <= asOf,
          )
          .sort((left, right) => right.source.through.getTime() - left.source.through.getTime())
          .slice(0, limit),
      ),
    deleteOwnedConversation: ({ ownerId, conversationId }) => {
      for (let index = records.length - 1; index >= 0; index -= 1) {
        const record = records[index];
        if (record?.ownerId === ownerId && record.source.conversationId === conversationId) {
          records.splice(index, 1);
        }
      }
      return Promise.resolve();
    },
  };
}

function generatedChapter(): Awaited<ReturnType<ContinuityChapterGeneratorPort['generate']>> {
  return {
    content: 'Lila sigue perdida y la búsqueda continúa.',
    model: 'gpt-5.4-mini',
    instruction: CONTINUITY_CHAPTER_INSTRUCTION,
  };
}

function chapter(fingerprint: string, content: string, through: string): ContinuityChapterRecord {
  return Object.freeze({
    ownerId: OWNER_ID,
    grimorioId: GRIMORIO_ID,
    content,
    source: Object.freeze({
      conversationId: `conversation-${fingerprint.slice(0, 1)}`,
      firstTurnId: `user-${fingerprint.slice(0, 1)}`,
      lastTurnId: `assistant-${fingerprint.slice(0, 1)}`,
      turnCount: 2,
      from: new Date(`2026-08-04T${through}:00.000Z`),
      through: new Date(`2026-08-04T${through}:00.000Z`),
      fingerprint,
    }),
    generation: Object.freeze({
      model: 'gpt-5.4-mini',
      instructionId: CONTINUITY_CHAPTER_INSTRUCTION.id,
      instructionVersion: CONTINUITY_CHAPTER_INSTRUCTION.version,
      instructionHash: CONTINUITY_CHAPTER_INSTRUCTION.contentHash,
    }),
    generatedAt: GENERATED_AT,
  });
}

function turn(
  turnId: string,
  sourceUserMessageId: string,
  role: 'user' | 'assistant',
  content: string,
  time: string,
): OwnedConversationHistoryTurn {
  return {
    turnId,
    sourceUserMessageId,
    role,
    content,
    sourceMessageId: sourceUserMessageId,
    createdAt: new Date(`2026-08-04T${time}:00.000Z`),
  };
}
