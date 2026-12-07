export const CONTINUITY_CHAPTER_STORE = Symbol('CONTINUITY_CHAPTER_STORE');

export const CONTINUITY_CHAPTER_RETENTION_LIMIT = 64;
export const CONTINUITY_CHAPTER_CONTENT_MAX_CHARACTERS = 320;

export interface ContinuityChapterSourceProvenance {
  readonly conversationId: string;
  readonly firstTurnId: string;
  readonly lastTurnId: string;
  readonly turnCount: number;
  readonly from: Date;
  readonly through: Date;
  readonly fingerprint: string;
}

export interface ContinuityChapterRecord {
  readonly ownerId: string;
  readonly grimorioId: string;
  readonly content: string;
  readonly source: ContinuityChapterSourceProvenance;
  readonly generation: {
    readonly model: string;
    readonly instructionId: string;
    readonly instructionVersion: string;
    readonly instructionHash: string;
  };
  readonly generatedAt: Date;
}

export type AppendContinuityChapterResult =
  | {
      readonly outcome: 'created' | 'unchanged';
      readonly chapter: ContinuityChapterRecord;
    }
  | {
      readonly outcome: 'discarded_retention';
    };

export interface ContinuityChapterStorePort {
  readOwnedSource(input: {
    readonly ownerId: string;
    readonly grimorioId: string;
    readonly sourceFingerprint: string;
  }): Promise<ContinuityChapterRecord | null>;

  appendOwned(input: ContinuityChapterRecord): Promise<AppendContinuityChapterResult>;

  listOwnedRecent(input: {
    readonly ownerId: string;
    readonly grimorioId: string;
    readonly asOf: Date;
    readonly limit: number;
  }): Promise<readonly ContinuityChapterRecord[]>;

  deleteOwnedConversation(input: {
    readonly ownerId: string;
    readonly conversationId: string;
  }): Promise<void>;
}
