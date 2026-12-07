import { type ContinuityChapterGeneratorPort } from '../application/continuity-chapter-generator.port';
export interface OpenAIContinuityChapterResponse {
  readonly output_text?: string;
  readonly model?: string;
  readonly status?: 'completed' | 'failed' | 'in_progress' | 'cancelled' | 'queued' | 'incomplete';
  readonly refused?: boolean;
}
export interface OpenAIContinuityChapterResponsesClient {
  create(body: Readonly<Record<string, unknown>>): Promise<OpenAIContinuityChapterResponse>;
}
export declare class OpenAIContinuityChapterGeneratorAdapter implements ContinuityChapterGeneratorPort {
  private readonly responses;
  constructor(responses: OpenAIContinuityChapterResponsesClient);
  generate(
    input: Parameters<ContinuityChapterGeneratorPort['generate']>[0],
  ): ReturnType<ContinuityChapterGeneratorPort['generate']>;
}
export declare class UnavailableContinuityChapterGenerator implements ContinuityChapterGeneratorPort {
  generate(
    input: Parameters<ContinuityChapterGeneratorPort['generate']>[0],
  ): ReturnType<ContinuityChapterGeneratorPort['generate']>;
}
