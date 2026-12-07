import { type PrepareModelRequestLayersInput } from './prepare-model-request-layers';
import type { PreparedConversationMinimalPolicyRequest } from './prepared-conversation-minimal-policy-request';
export interface PrepareConversationMinimalPolicyRequestInput extends PrepareModelRequestLayersInput {
  readonly responseModeOverride?: string;
}
export declare function prepareConversationMinimalPolicyRequest(
  input: PrepareConversationMinimalPolicyRequestInput,
): PreparedConversationMinimalPolicyRequest;
