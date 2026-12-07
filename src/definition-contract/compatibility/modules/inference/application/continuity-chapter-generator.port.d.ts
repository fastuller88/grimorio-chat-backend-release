export declare const CONTINUITY_CHAPTER_GENERATOR: unique symbol;
export declare const CONTINUITY_CHAPTER_GENERATOR_MODEL: string;
export declare const CONTINUITY_CHAPTER_GENERATOR_MAX_OUTPUT_TOKENS: number;
export declare const CONTINUITY_CHAPTER_INSTRUCTION: Readonly<{
  id: 'continuity-chapter-mini';
  version: '1.0.0';
  content: string;
  contentHash: string;
}>;
export interface ContinuityChapterGeneratorTurn {
  readonly label: `t${number}`;
  readonly role: 'user' | 'assistant';
  readonly content: string;
  readonly createdAt: string;
}
export interface ContinuityChapterGeneratorPort {
  generate(input: { readonly turns: readonly ContinuityChapterGeneratorTurn[] }): Promise<{
    readonly content: string;
    readonly model: string;
    readonly instruction: {
      readonly id: string;
      readonly version: string;
      readonly contentHash: string;
    };
  }>;
}
export type ContinuityChapterGenerationFailureReason =
  | 'unavailable'
  | 'provider_failed'
  | 'refused'
  | 'incomplete_output'
  | 'empty_output'
  | 'invalid_output'
  | 'unexpected_model';
export declare class ContinuityChapterGenerationError extends Error {
  readonly reason: ContinuityChapterGenerationFailureReason;
  constructor(reason: ContinuityChapterGenerationFailureReason);
}
