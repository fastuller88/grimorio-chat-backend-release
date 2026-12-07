import type { PrepareHistoryMessageInput } from './prepare-model-request-layers';
import type { PreparedModelRequest } from './prepared-model-request';
import type { PreparedContextConvivenciaRequest } from './prepared-context-convivencia-request';
import type { PersonalMemoryCandidateInput } from './prepare-human-approved-conversation-request';
import type { PreparedCurrentUserImage } from './prepared-model-request';
export declare const MODEL_REQUEST_PREPARER: unique symbol;
export type InferenceContextPolicy = 'conversation-context-v1' | 'context-convivencia-policy';
export type PreparedInferenceRequest = PreparedModelRequest | PreparedContextConvivenciaRequest;
export interface ModelRequestPreparationInput {
  readonly ownerId: string;
  readonly currentUserMessage: string;
  readonly currentSourceMessageId?: string;
  readonly currentUserMessageCreatedAt?: Date | string;
  readonly currentUserImage?: Omit<PreparedCurrentUserImage, 'provenance'>;
  readonly history?: readonly PrepareHistoryMessageInput[];
  readonly memories?: readonly PersonalMemoryCandidateInput[];
  readonly grimorio?: {
    readonly releaseVersion: string;
    readonly chunks: readonly {
      readonly headingPath: readonly string[];
      readonly content: string;
    }[];
  };
}
export interface ModelRequestPreparer {
  readonly policy: InferenceContextPolicy;
  prepare(input: ModelRequestPreparationInput): PreparedInferenceRequest;
}
export declare class ConfiguredModelRequestPreparer implements ModelRequestPreparer {
  readonly policy: InferenceContextPolicy;
  constructor(policy: InferenceContextPolicy);
  prepare(input: ModelRequestPreparationInput): PreparedInferenceRequest;
}
