import type {
  ContextSelectorDecision,
  ContextSelectorInput,
  ContextSelectorPort,
} from '../application/ostar/context-selector.port';
interface OpenAISelectorResponse {
  readonly output_text?: string;
  readonly refused?: boolean;
}
export interface OpenAISelectorResponsesClient {
  create(body: Readonly<Record<string, unknown>>): Promise<OpenAISelectorResponse>;
}
export declare class OpenAIContextSelectorAdapter implements ContextSelectorPort {
  private readonly responses;
  private readonly model;
  private readonly selectionPolicy;
  constructor(
    responses: OpenAISelectorResponsesClient,
    model: string,
    selectionPolicy?: 'ordinary' | 'canonical-library-v2',
  );
  select(input: ContextSelectorInput): Promise<ContextSelectorDecision>;
}
export {};
