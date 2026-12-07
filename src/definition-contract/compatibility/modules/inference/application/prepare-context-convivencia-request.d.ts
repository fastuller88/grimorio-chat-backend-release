import { type PrepareHistoryMessageInput } from './prepare-model-request-layers';
import type { PreparedContextConvivenciaRequest } from './prepared-context-convivencia-request';
import type { PreparedCurrentUserImage } from './prepared-model-request';
import type { PersonalMemoryCandidateInput } from './prepare-human-approved-conversation-request';
export interface ContextHistoryCandidateInput extends PrepareHistoryMessageInput {
  readonly materiallyRelevant: boolean;
}
export interface ContextMemoryCandidateInput extends PersonalMemoryCandidateInput {
  readonly supersededByCurrentMessage?: boolean;
}
export interface PrepareContextConvivenciaRequestInput {
  readonly ownerId: string;
  readonly currentUserMessage: string;
  readonly currentSourceMessageId?: string;
  readonly currentUserMessageCreatedAt?: Date | string;
  readonly currentUserImage?: Omit<PreparedCurrentUserImage, 'provenance'>;
  readonly history?: readonly ContextHistoryCandidateInput[];
  readonly memories?: readonly ContextMemoryCandidateInput[];
  readonly grimorio?: {
    readonly releaseVersion: string;
    readonly materiallyRequired: boolean;
    readonly chunks: readonly {
      readonly headingPath: readonly string[];
      readonly content: string;
    }[];
  };
}
export declare function prepareContextConvivenciaRequest(
  input: PrepareContextConvivenciaRequestInput,
): PreparedContextConvivenciaRequest;
