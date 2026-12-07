import type * as DefinitionContract from '../../../definition-contract/compatibility/modules/inference/infrastructure/openai-context-selector.adapter';
// Transitional typed ABI; implementation is supplied by the injected server definition.
import { getDefinitionBinding } from '../../../definition-contract/definition-bindings';
export const OpenAIContextSelectorAdapter: typeof DefinitionContract.OpenAIContextSelectorAdapter =
  getDefinitionBinding(
    'modules/inference/infrastructure/openai-context-selector.adapter',
    'OpenAIContextSelectorAdapter',
  );
export type OpenAIContextSelectorAdapter = DefinitionContract.OpenAIContextSelectorAdapter;
export type { OpenAISelectorResponsesClient } from '../../../definition-contract/compatibility/modules/inference/infrastructure/openai-context-selector.adapter';
