import type { PreparedInferenceRequest } from './model-request-preparer';
import type { OstarContextPlan } from './ostar/ostar-context-contracts';
import type { OrganicLineageGuidance } from './lineage/prepare-organic-lineage-guidance';
export declare const LANGUAGE_MODEL_PORT: unique symbol;
export declare const LANGUAGE_MODEL_CATALOG: unique symbol;
export type LanguageModelMode = 'deterministic' | 'openai';
export interface LanguageModelSelection {
  mode: LanguageModelMode;
  model: string;
  runtimeId?: 'local-deterministic-v1' | 'ostar-v1' | 'canonical-library-v1' | 'organism-v1';
  contextPolicy?:
    | 'conversation-context-v1'
    | 'context-convivencia-policy'
    | 'sabio-ostar-context-v1'
    | 'sabio-canonical-library-v1'
    | 'sabio-organism-v1';
}
export interface LanguageModelCatalogSnapshot {
  defaultMode: LanguageModelMode;
  defaultModel: string;
  openAIAvailable: boolean;
  allowedModels: string[];
}
export declare class LanguageModelSelectionError extends Error {
  readonly reason: 'model_not_allowed' | 'openai_unavailable';
  constructor(reason: 'model_not_allowed' | 'openai_unavailable');
}
export interface LanguageModelCatalog {
  snapshot(): LanguageModelCatalogSnapshot;
  validateSelection(selection: LanguageModelSelection): LanguageModelSelection;
}
export interface LanguageModelInput {
  sourceMessageId: string;
  request: LanguageModelRequest;
  selection?: LanguageModelSelection;
  model?: string;
  signal: AbortSignal;
  organicLineageGuidance?: OrganicLineageGuidance;
  resolvedInputImages?: readonly ResolvedInputImage[];
}
export interface ResolvedInputImage {
  readonly id: string;
  readonly dataUrl: string;
}
export type LanguageModelRequest = PreparedInferenceRequest | OstarContextPlan;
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
export declare class LanguageModelError extends Error {
  readonly code: LanguageModelErrorCode;
  constructor(code: LanguageModelErrorCode);
}
export interface LanguageModelCompletionMetadata {
  model: string;
  inputTokenCount?: number;
  outputTokenCount?: number;
  totalTokenCount?: number;
}
export type LanguageModelStreamEvent =
  | {
      type: 'text_delta';
      delta: string;
    }
  | {
      type: 'completed';
      metadata: LanguageModelCompletionMetadata;
    };
export interface LanguageModelPort {
  streamResponse(input: LanguageModelInput): AsyncIterable<LanguageModelStreamEvent>;
}
