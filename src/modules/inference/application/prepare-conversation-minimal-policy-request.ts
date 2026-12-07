import type * as DefinitionContract from '../../../definition-contract/compatibility/modules/inference/application/prepare-conversation-minimal-policy-request';
// Transitional typed ABI; implementation is supplied by the injected server definition.
import { getDefinitionBinding } from '../../../definition-contract/definition-bindings';
export const prepareConversationMinimalPolicyRequest: typeof DefinitionContract.prepareConversationMinimalPolicyRequest =
  getDefinitionBinding(
    'modules/inference/application/prepare-conversation-minimal-policy-request',
    'prepareConversationMinimalPolicyRequest',
  );
export type { PrepareConversationMinimalPolicyRequestInput } from '../../../definition-contract/compatibility/modules/inference/application/prepare-conversation-minimal-policy-request';
