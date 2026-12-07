import type * as DefinitionContract from '../../../definition-contract/compatibility/modules/inference/application/prepare-human-approved-conversation-request';
// Transitional typed ABI; implementation is supplied by the injected server definition.
import { getDefinitionBinding } from '../../../definition-contract/definition-bindings';
export const HUMAN_APPROVED_HISTORY_LIMIT: typeof DefinitionContract.HUMAN_APPROVED_HISTORY_LIMIT =
  getDefinitionBinding(
    'modules/inference/application/prepare-human-approved-conversation-request',
    'HUMAN_APPROVED_HISTORY_LIMIT',
  );
export const HUMAN_APPROVED_MEMORY_LIMIT: typeof DefinitionContract.HUMAN_APPROVED_MEMORY_LIMIT =
  getDefinitionBinding(
    'modules/inference/application/prepare-human-approved-conversation-request',
    'HUMAN_APPROVED_MEMORY_LIMIT',
  );
export const HUMAN_APPROVED_KNOWLEDGE_LIMIT: typeof DefinitionContract.HUMAN_APPROVED_KNOWLEDGE_LIMIT =
  getDefinitionBinding(
    'modules/inference/application/prepare-human-approved-conversation-request',
    'HUMAN_APPROVED_KNOWLEDGE_LIMIT',
  );
export const prepareHumanApprovedConversationRequest: typeof DefinitionContract.prepareHumanApprovedConversationRequest =
  getDefinitionBinding(
    'modules/inference/application/prepare-human-approved-conversation-request',
    'prepareHumanApprovedConversationRequest',
  );
export type {
  PersonalMemoryCandidateInput,
  PrepareHumanApprovedConversationRequestInput,
} from '../../../definition-contract/compatibility/modules/inference/application/prepare-human-approved-conversation-request';
