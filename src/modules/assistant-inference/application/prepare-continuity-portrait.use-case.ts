import type {
  ContinuityChapterRecord,
  ContinuityChapterStorePort,
} from '../../conversations/application/continuity-chapter-store.port';
import type { ContinuityNoteContext } from '../../inference/application/continuity-note-context';
import { createContinuityNoteContext } from '../../inference/application/continuity-note-context';

export const CONTINUITY_PORTRAIT_MAX_CHAPTERS = 6;

export class PrepareContinuityPortraitUseCase {
  constructor(private readonly chapters: ContinuityChapterStorePort) {}

  async execute(input: {
    readonly ownerId: string;
    readonly grimorioId: string;
    readonly asOf: Date;
  }): Promise<
    | {
        readonly context: ContinuityNoteContext;
        readonly sourceFingerprints: readonly string[];
      }
    | undefined
  > {
    const chapters = await this.chapters.listOwnedRecent({
      ownerId: input.ownerId,
      grimorioId: input.grimorioId,
      asOf: input.asOf,
      limit: CONTINUITY_PORTRAIT_MAX_CHAPTERS,
    });
    for (const chapter of chapters) {
      if (
        chapter.ownerId !== input.ownerId ||
        chapter.grimorioId !== input.grimorioId ||
        chapter.source.through > input.asOf ||
        chapter.generatedAt > input.asOf
      ) {
        throw new Error('Continuity chapter store returned an unavailable record');
      }
    }
    const selected = selectWholeChapters(chapters);
    if (selected.length === 0) return undefined;
    return Object.freeze({
      context: createContinuityNoteContext({
        asOf: selected.at(-1)!.source.through,
        content: selected.map(({ content }) => content).join('\n\n'),
      }),
      sourceFingerprints: Object.freeze(selected.map(({ source }) => source.fingerprint)),
    });
  }
}

function selectWholeChapters(
  newestFirst: readonly ContinuityChapterRecord[],
): readonly ContinuityChapterRecord[] {
  const selected: ContinuityChapterRecord[] = [];
  let characters = 0;
  for (const chapter of newestFirst.slice(0, CONTINUITY_PORTRAIT_MAX_CHAPTERS)) {
    const separator = selected.length === 0 ? 0 : 2;
    if (characters + separator + chapter.content.length > 1_200) continue;
    selected.unshift(chapter);
    characters += separator + chapter.content.length;
  }
  return Object.freeze(selected);
}
