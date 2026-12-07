import type * as DefinitionContract from '../../../definition-contract/compatibility/modules/inference/application/conversation-context-policy';
// Transitional typed ABI; implementation is supplied by the injected server definition.
import { getDefinitionBinding } from '../../../definition-contract/definition-bindings';
export const CONVERSATION_CONTEXT_POLICY_ID: typeof DefinitionContract.CONVERSATION_CONTEXT_POLICY_ID =
  getDefinitionBinding(
    'modules/inference/application/conversation-context-policy',
    'CONVERSATION_CONTEXT_POLICY_ID',
  );
export const CONVERSATION_CONTEXT_POLICY_VERSION: typeof DefinitionContract.CONVERSATION_CONTEXT_POLICY_VERSION =
  getDefinitionBinding(
    'modules/inference/application/conversation-context-policy',
    'CONVERSATION_CONTEXT_POLICY_VERSION',
  );
export const CONVERSATION_CONTEXT_POLICY_CONTENT: typeof DefinitionContract.CONVERSATION_CONTEXT_POLICY_CONTENT =
  getDefinitionBinding(
    'modules/inference/application/conversation-context-policy',
    'CONVERSATION_CONTEXT_POLICY_CONTENT',
  );
export const RESPONSE_MODE_INSTRUCTIONS: typeof DefinitionContract.RESPONSE_MODE_INSTRUCTIONS =
  getDefinitionBinding(
    'modules/inference/application/conversation-context-policy',
    'RESPONSE_MODE_INSTRUCTIONS',
  );
