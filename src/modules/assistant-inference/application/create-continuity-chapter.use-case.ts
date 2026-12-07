import { createHash } from 'node:crypto';

import {
  CONTINUITY_CHAPTER_CONTENT_MAX_CHARACTERS,
  type ContinuityChapterRecord,
  type ContinuityChapterSourceProvenance,
  type ContinuityChapterStorePort,
} from '../../conversations/application/continuity-chapter-store.port';
import type { GrimorioScopeResolverPort } from '../../conversations/application/grimorio-scope-resolver.port';
import type {
  OwnedConversationHistoryReader,
  OwnedConversationHistoryTurn,
} from '../../conversations/application/owned-conversation-history-reader';
import type { Clock } from '../../conversations/application/ports/clock';
import {
  CONTINUITY_CHAPTER_INSTRUCTION,
  type ContinuityChapterGeneratorPort,
  type ContinuityChapterGeneratorTurn,
} from '../../inference/application/continuity-chapter-generator.port';

export class ContinuityChapterSourceUnavailableError extends Error {
  constructor() {
    super('Continuity chapter source is unavailable');
    this.name = 'ContinuityChapterSourceUnavailableError';
  }
}

export class CreateContinuityChapterUseCase {
  constructor(
    private readonly scopes: GrimorioScopeResolverPort,
    private readonly history: OwnedConversationHistoryReader,
    private readonly chapters: ContinuityChapterStorePort,
    private readonly generator: ContinuityChapterGeneratorPort,
    private readonly clock: Clock,
  ) {}

  async execute(input: {
    readonly ownerId: string;
    readonly conversationId: string;
    readonly completedThroughTurnId: string;
    readonly asOf: Date;
  }): Promise<
    | { readonly outcome: 'created' | 'unchanged'; readonly chapter: ContinuityChapterRecord }
    | { readonly outcome: 'discarded_retention' }
  > {
    const scope = await this.scopes.resolveOwnedConversationScope({
      ownerId: input.ownerId,
      conversationId: input.conversationId,
    });
    if (scope === null) throw new ContinuityChapterSourceUnavailableError();
    const history = await this.history.readOwnedConversationHistory(
      input.conversationId,
      input.ownerId,
      { asOf: input.asOf },
    );
    if (history === null) throw new ContinuityChapterSourceUnavailableError();
    const exchange = selectCompletedExchange(history, input.completedThroughTurnId, input.asOf);
    const source = createSourceProvenance(input.conversationId, scope.grimorioId, exchange);
    const existing = await this.chapters.readOwnedSource({
      ownerId: input.ownerId,
      grimorioId: scope.grimorioId,
      sourceFingerprint: source.fingerprint,
    });
    if (existing !== null) {
      assertOwnedChapter(existing, input.ownerId, scope.grimorioId);
      return Object.freeze({ outcome: 'unchanged', chapter: existing });
    }

    const generated = await this.generator.generate({ turns: toGeneratorTurns(exchange) });
    assertGeneration(generated);
    const result = await this.chapters.appendOwned(
      Object.freeze({
        ownerId: input.ownerId,
        grimorioId: scope.grimorioId,
        content: generated.content.trim(),
        source,
        generation: Object.freeze({
          model: generated.model,
          instructionId: generated.instruction.id,
          instructionVersion: generated.instruction.version,
          instructionHash: generated.instruction.contentHash,
        }),
        generatedAt: this.clock.now(),
      }),
    );
    if (result.outcome === 'discarded_retention') return result;
    assertOwnedChapter(result.chapter, input.ownerId, scope.grimorioId);
    return Object.freeze(result);
  }
}

export function selectCompletedExchange(
  history: readonly OwnedConversationHistoryTurn[],
  completedThroughTurnId: string,
  asOf: Date,
): readonly OwnedConversationHistoryTurn[] {
  const completed = history.find(({ turnId }) => turnId === completedThroughTurnId);
  if (completed === undefined || completed.role !== 'assistant' || completed.createdAt > asOf) {
    throw new ContinuityChapterSourceUnavailableError();
  }
  const exchange = history.filter(
    ({ sourceUserMessageId, createdAt }) =>
      sourceUserMessageId === completed.sourceUserMessageId && createdAt <= asOf,
  );
  if (
    exchange.length < 2 ||
    exchange[0]?.role !== 'user' ||
    exchange.at(-1)?.turnId !== completedThroughTurnId
  ) {
    throw new ContinuityChapterSourceUnavailableError();
  }
  let previous = Number.NEGATIVE_INFINITY;
  for (const turn of exchange) {
    const timestamp = turn.createdAt.getTime();
    if (!Number.isFinite(timestamp) || timestamp < previous) {
      throw new ContinuityChapterSourceUnavailableError();
    }
    previous = timestamp;
  }
  return Object.freeze(exchange.map((turn) => Object.freeze({ ...turn })));
}

function createSourceProvenance(
  conversationId: string,
  grimorioId: string,
  turns: readonly OwnedConversationHistoryTurn[],
): ContinuityChapterSourceProvenance {
  const first = turns[0];
  const last = turns.at(-1);
  if (first === undefined || last === undefined)
    throw new ContinuityChapterSourceUnavailableError();
  return Object.freeze({
    conversationId,
    firstTurnId: first.turnId,
    lastTurnId: last.turnId,
    turnCount: turns.length,
    from: first.createdAt,
    through: last.createdAt,
    fingerprint: createHash('sha256')
      .update(
        JSON.stringify({
          grimorioId,
          conversationId,
          turns: turns.map(({ turnId, sourceUserMessageId, role, content, createdAt }) => ({
            turnId,
            sourceUserMessageId,
            role,
            content,
            createdAt: createdAt.toISOString(),
          })),
        }),
        'utf8',
      )
      .digest('hex'),
  });
}

function toGeneratorTurns(
  turns: readonly OwnedConversationHistoryTurn[],
): readonly ContinuityChapterGeneratorTurn[] {
  return Object.freeze(
    turns.map((turn, index) =>
      Object.freeze({
        label: `t${index + 1}` as const,
        role: turn.role,
        content: turn.content,
        createdAt: turn.createdAt.toISOString(),
      }),
    ),
  );
}

function assertGeneration(
  generated: Awaited<ReturnType<ContinuityChapterGeneratorPort['generate']>>,
): void {
  const content = generated.content.trim();
  if (
    content.length === 0 ||
    content.length > CONTINUITY_CHAPTER_CONTENT_MAX_CHARACTERS ||
    !/^gpt-5\.4-mini(?:-\d{4}-\d{2}-\d{2})?$/u.test(generated.model) ||
    generated.instruction.id !== CONTINUITY_CHAPTER_INSTRUCTION.id ||
    generated.instruction.version !== CONTINUITY_CHAPTER_INSTRUCTION.version ||
    generated.instruction.contentHash !== CONTINUITY_CHAPTER_INSTRUCTION.contentHash
  ) {
    throw new Error('Continuity chapter generation is invalid');
  }
}

function assertOwnedChapter(
  chapter: ContinuityChapterRecord,
  ownerId: string,
  grimorioId: string,
): void {
  if (chapter.ownerId !== ownerId || chapter.grimorioId !== grimorioId) {
    throw new Error('Continuity chapter store returned a foreign record');
  }
}
