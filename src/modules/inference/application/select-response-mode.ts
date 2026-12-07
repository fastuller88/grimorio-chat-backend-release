import type * as DefinitionContract from '../../../definition-contract/compatibility/modules/inference/application/select-response-mode';
// Transitional typed ABI; implementation is supplied by the injected server definition.
import { getDefinitionBinding } from '../../../definition-contract/definition-bindings';
export const selectResponseMode: typeof DefinitionContract.selectResponseMode =
  getDefinitionBinding('modules/inference/application/select-response-mode', 'selectResponseMode');
