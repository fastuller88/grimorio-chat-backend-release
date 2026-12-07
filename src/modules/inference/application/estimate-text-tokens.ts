import type * as DefinitionContract from '../../../definition-contract/compatibility/modules/inference/application/estimate-text-tokens';
// Transitional typed ABI; implementation is supplied by the injected server definition.
import { getDefinitionBinding } from '../../../definition-contract/definition-bindings';
export const estimateTextTokens: typeof DefinitionContract.estimateTextTokens =
  getDefinitionBinding('modules/inference/application/estimate-text-tokens', 'estimateTextTokens');
