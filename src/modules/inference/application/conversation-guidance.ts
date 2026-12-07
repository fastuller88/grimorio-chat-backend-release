import type * as DefinitionContract from '../../../definition-contract/compatibility/modules/inference/application/conversation-guidance';
// Transitional typed ABI; implementation is supplied by the injected server definition.
import { getDefinitionBinding } from '../../../definition-contract/definition-bindings';
export const selectConversationGuidance: typeof DefinitionContract.selectConversationGuidance =
  getDefinitionBinding(
    'modules/inference/application/conversation-guidance',
    'selectConversationGuidance',
  );
export const formatConversationGuidance: typeof DefinitionContract.formatConversationGuidance =
  getDefinitionBinding(
    'modules/inference/application/conversation-guidance',
    'formatConversationGuidance',
  );
export type {
  ConversationPrimaryIntent,
  ConversationTone,
  ConversationDepth,
  ConversationStructure,
  ConversationGuidanceConfidence,
  ConversationGuidance,
} from '../../../definition-contract/compatibility/modules/inference/application/conversation-guidance';
