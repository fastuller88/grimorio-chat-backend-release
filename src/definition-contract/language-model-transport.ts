/** Public transport contracts; definitions own the concrete input and request types. */
export type LanguageModelMode = 'deterministic' | 'openai';

export interface LanguageModelSelection {
  mode: LanguageModelMode;
  model: string;
}

export interface ModelRoutingInput {
  selection?: LanguageModelSelection;
  model?: string;
}

export interface LanguageModelCatalogSnapshot {
  defaultMode: LanguageModelMode;
  defaultModel: string;
  openAIAvailable: boolean;
  allowedModels: string[];
}

export class LanguageModelSelectionError extends Error {
  constructor(readonly reason: 'model_not_allowed' | 'openai_unavailable') {
    super(`Language model selection failed: ${reason}`);
    this.name = 'LanguageModelSelectionError';
  }
}

export interface LanguageModelCatalog {
  snapshot(): LanguageModelCatalogSnapshot;
  validateSelection<T extends LanguageModelSelection>(selection: T): T;
}

export type LanguageModelErrorCode =
  | 'authentication_failed'
  | 'quota_exhausted'
  | 'rate_limited'
  | 'request_rejected'
  | 'content_filtered'
  | 'output_limit_reached'
  | 'timed_out'
  | 'unavailable'
  | 'provider_failed'
  | 'provider_incomplete'
  | 'provider_error'
  | 'provider_stream_ended'
  | 'provider_sdk_error'
  | 'adapter_protocol_error'
  | 'unexpected_provider_response';

export class LanguageModelError extends Error {
  constructor(readonly code: LanguageModelErrorCode) {
    super(`Language model request failed: ${code}`);
    this.name = 'LanguageModelError';
  }
}

export interface LanguageModelCompletionMetadata {
  model: string;
  inputTokenCount?: number;
  outputTokenCount?: number;
  totalTokenCount?: number;
}

export type LanguageModelStreamEvent =
  | { type: 'text_delta'; delta: string }
  | { type: 'completed'; metadata: LanguageModelCompletionMetadata };

export interface LanguageModelPort<TInput> {
  streamResponse(input: TInput): AsyncIterable<LanguageModelStreamEvent>;
}
