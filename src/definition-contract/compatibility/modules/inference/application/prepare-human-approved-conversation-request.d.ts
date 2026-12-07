import { type PrepareModelRequestLayersInput } from './prepare-model-request-layers';
import type {
  PersonalMemoryKind,
  PersonalMemoryStatus,
  PreparedHumanApprovedConversationRequest,
} from './prepared-human-approved-conversation-request';
export declare const HUMAN_APPROVED_HISTORY_LIMIT: Readonly<{
  maxMessages: number;
  maxEstimatedTokens: number;
}>;
export declare const HUMAN_APPROVED_MEMORY_LIMIT: number;
export declare const HUMAN_APPROVED_KNOWLEDGE_LIMIT: number;
export interface PersonalMemoryCandidateInput {
  readonly id: string;
  readonly ownerId: string;
  readonly kind: PersonalMemoryKind;
  readonly content?: string;
  readonly status: PersonalMemoryStatus;
  readonly confidence: number;
  readonly sourceMessageIds: readonly string[];
  readonly version: number;
  readonly materiallyRelevant: boolean;
}
export interface PrepareHumanApprovedConversationRequestInput extends Omit<
  PrepareModelRequestLayersInput,
  'historyLimit'
> {
  readonly ownerId: string;
  readonly memories?: readonly PersonalMemoryCandidateInput[];
  readonly responseModeOverride?: string;
}
export declare function prepareHumanApprovedConversationRequest(
  input: PrepareHumanApprovedConversationRequestInput,
): PreparedHumanApprovedConversationRequest;
