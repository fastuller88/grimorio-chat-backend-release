import type { GetAssistantResponseUseCase } from '../../conversations/application/get-assistant-response.use-case';
import { AssistantResponseNotFoundError } from '../../conversations/application/conversation.errors';
import type { AssistantResponse } from '../../conversations/domain/assistant-response';
import type { GetMemoryUseCase } from '../../memory/application/get-memory.use-case';
import { MemoryNotFoundError } from '../../memory/application/memory.errors';
import type { Memory } from '../../memory/domain/memory';
import type { GetOwnedActiveMemoryCandidate } from '../../memory/evolution/application/get-owned-active-memory-candidate';
import type { EvolutionMemoryCandidate } from '../../memory/evolution/domain/memory-evolution';
import type { GrimorioScopeResolverPort } from '../../conversations/application/grimorio-scope-resolver.port';
import type {
  ContinuityChapterRecord,
  ContinuityChapterStorePort,
} from '../../conversations/application/continuity-chapter-store.port';

export type DevelopmentSelectedMemoryResolution =
  | {
      memoryId: string;
      selectedVersion: number;
      availability: 'exact';
      current: DevelopmentSelectedMemory;
    }
  | {
      memoryId: string;
      selectedVersion: number;
      availability: 'changed';
      current: DevelopmentSelectedMemory;
    }
  | {
      memoryId: string;
      selectedVersion: number;
      availability: 'unavailable';
      current: null;
    };

export interface DevelopmentSelectedMemory {
  content: string;
  version: number;
  kind: Memory['kind'];
  origin: Memory['origin'];
  status: Memory['status'];
  updatedAt: Date;
}

export interface DevelopmentChatInspectedResponse {
  response: AssistantResponse;
  selectedMemories: readonly DevelopmentSelectedMemoryResolution[];
  continuity: DevelopmentContinuityResolution;
}

export interface DevelopmentContinuityChapter {
  content: string;
  sourceFingerprint: string;
  generatedAt: Date;
  through: Date;
}

export interface DevelopmentContinuityResolution {
  responseMode: 'source_bound_chapters' | 'not_used';
  portrait: {
    sourceFingerprints: readonly string[];
    availability: 'not_used' | 'exact' | 'partial' | 'unavailable';
    content: string | null;
    chapters: readonly DevelopmentContinuityChapter[];
  };
  creationStatus: 'created' | 'not_created' | 'not_applicable' | 'unavailable';
  createdFromResponse: DevelopmentContinuityChapter | null;
}

export class InspectDevelopmentChatResponseUseCase {
  constructor(
    private readonly getResponse: GetAssistantResponseUseCase,
    private readonly getMemory: GetMemoryUseCase,
    private readonly getEvolutionMemory?: GetOwnedActiveMemoryCandidate,
    private readonly scopes?: GrimorioScopeResolverPort,
    private readonly continuityChapters?: ContinuityChapterStorePort,
  ) {}

  async execute(
    conversationId: string,
    responseId: string,
    ownerId: string,
  ): Promise<DevelopmentChatInspectedResponse> {
    const response = await this.getResponse.execute(responseId, ownerId);
    if (response.conversationId !== conversationId) {
      throw new AssistantResponseNotFoundError();
    }
    const selectedMemories = await Promise.all(
      (response.contextProvenance?.memories ?? []).map(async (selected) => {
        try {
          const memory = await this.getMemory.execute(selected.memoryId, ownerId);
          return {
            memoryId: selected.memoryId,
            selectedVersion: selected.version,
            availability: memory.version === selected.version ? 'exact' : 'changed',
            current: this.mapMemory(memory),
          } satisfies DevelopmentSelectedMemoryResolution;
        } catch (error: unknown) {
          if (error instanceof MemoryNotFoundError) {
            const evolution = await this.resolveEvolutionMemory(
              selected.memoryId,
              conversationId,
              ownerId,
            );
            if (evolution !== null) {
              return {
                memoryId: selected.memoryId,
                selectedVersion: selected.version,
                availability: evolution.version === selected.version ? 'exact' : 'changed',
                current: this.mapEvolutionMemory(evolution),
              } satisfies DevelopmentSelectedMemoryResolution;
            }
            return {
              memoryId: selected.memoryId,
              selectedVersion: selected.version,
              availability: 'unavailable',
              current: null,
            } satisfies DevelopmentSelectedMemoryResolution;
          }
          throw error;
        }
      }),
    );
    const continuity = await this.resolveContinuity(response, ownerId);
    return { response, selectedMemories, continuity };
  }

  private async resolveContinuity(
    response: AssistantResponse,
    ownerId: string,
  ): Promise<DevelopmentContinuityResolution> {
    const sourceFingerprints = Object.freeze([
      ...(response.contextProvenance?.continuityPortrait?.sourceFingerprints ?? []),
    ]);
    const responseMode =
      sourceFingerprints.length > 0 ? ('source_bound_chapters' as const) : ('not_used' as const);
    const unavailable = this.unavailableContinuity(responseMode, sourceFingerprints);
    if (this.scopes === undefined) return unavailable;
    const scope = await this.scopes.resolveOwnedConversationScope({
      ownerId,
      conversationId: response.conversationId,
    });
    if (scope === null) return unavailable;
    const [portrait, createdFromResponse] = await Promise.all([
      this.resolvePortrait(ownerId, scope.grimorioId, sourceFingerprints),
      this.resolveCreatedChapter(ownerId, scope.grimorioId, response.id),
    ]);
    return {
      responseMode,
      portrait,
      creationStatus: this.chapterCreationStatus(response, createdFromResponse),
      createdFromResponse,
    };
  }

  private async resolvePortrait(
    ownerId: string,
    grimorioId: string,
    sourceFingerprints: readonly string[],
  ): Promise<DevelopmentContinuityResolution['portrait']> {
    if (sourceFingerprints.length === 0) {
      return { sourceFingerprints, availability: 'not_used', content: null, chapters: [] };
    }
    if (this.continuityChapters === undefined) {
      return { sourceFingerprints, availability: 'unavailable', content: null, chapters: [] };
    }
    const records = await Promise.all(
      sourceFingerprints.map((sourceFingerprint) =>
        this.continuityChapters!.readOwnedSource({ ownerId, grimorioId, sourceFingerprint }),
      ),
    );
    const available = records.filter(
      (record, index): record is ContinuityChapterRecord =>
        record !== null &&
        record.ownerId === ownerId &&
        record.grimorioId === grimorioId &&
        record.source.fingerprint === sourceFingerprints[index],
    );
    const chapters = Object.freeze(available.map((record) => this.mapChapter(record)));
    const exact = available.length === sourceFingerprints.length;
    return {
      sourceFingerprints,
      availability: exact ? 'exact' : available.length === 0 ? 'unavailable' : 'partial',
      content: exact ? chapters.map(({ content }) => content).join('\n\n') : null,
      chapters,
    };
  }

  private async resolveCreatedChapter(
    ownerId: string,
    grimorioId: string,
    responseId: string,
  ): Promise<DevelopmentContinuityChapter | null> {
    if (this.continuityChapters === undefined) return null;
    const recent = await this.continuityChapters.listOwnedRecent({
      ownerId,
      grimorioId,
      asOf: new Date(),
      limit: 64,
    });
    const created = recent.find(
      (chapter) =>
        chapter.ownerId === ownerId &&
        chapter.grimorioId === grimorioId &&
        chapter.source.lastTurnId === responseId,
    );
    return created === undefined ? null : this.mapChapter(created);
  }

  private unavailableContinuity(
    responseMode: DevelopmentContinuityResolution['responseMode'],
    sourceFingerprints: readonly string[],
  ): DevelopmentContinuityResolution {
    return {
      responseMode,
      portrait: {
        sourceFingerprints,
        availability: sourceFingerprints.length === 0 ? 'not_used' : 'unavailable',
        content: null,
        chapters: [],
      },
      creationStatus: 'unavailable',
      createdFromResponse: null,
    };
  }

  private chapterCreationStatus(
    response: AssistantResponse,
    created: DevelopmentContinuityChapter | null,
  ): DevelopmentContinuityResolution['creationStatus'] {
    if (
      response.status !== 'completed' ||
      (response.inferenceSelection?.contextPolicy !== 'sabio-ostar-context-v1' &&
        response.inferenceSelection?.contextPolicy !== 'sabio-canonical-library-v1' &&
        response.inferenceSelection?.contextPolicy !== 'sabio-organism-v1')
    ) {
      return 'not_applicable';
    }
    return created === null ? 'not_created' : 'created';
  }

  private mapChapter(chapter: ContinuityChapterRecord): DevelopmentContinuityChapter {
    return {
      content: chapter.content,
      sourceFingerprint: chapter.source.fingerprint,
      generatedAt: chapter.generatedAt,
      through: chapter.source.through,
    };
  }

  private mapMemory(memory: Memory): DevelopmentSelectedMemory {
    return {
      content: memory.content,
      version: memory.version,
      kind: memory.kind,
      origin: memory.origin,
      status: memory.status,
      updatedAt: memory.updatedAt,
    };
  }

  private async resolveEvolutionMemory(
    memoryId: string,
    conversationId: string,
    ownerId: string,
  ): Promise<EvolutionMemoryCandidate | null> {
    if (this.getEvolutionMemory === undefined) return null;
    return this.getEvolutionMemory.execute({ ownerId, conversationId, memoryId });
  }

  private mapEvolutionMemory(memory: EvolutionMemoryCandidate): DevelopmentSelectedMemory {
    return {
      content: memory.claim,
      version: memory.version,
      kind:
        memory.kind === 'episode'
          ? 'episode'
          : memory.kind === 'symbol'
            ? 'symbol'
            : memory.kind === 'preference' || memory.kind === 'conversation_convention'
              ? 'preference'
              : 'fact',
      origin: 'user_statement',
      status: 'confirmed',
      updatedAt: memory.updatedAt,
    };
  }
}
