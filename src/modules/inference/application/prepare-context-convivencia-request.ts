import type * as DefinitionContract from '../../../definition-contract/compatibility/modules/inference/application/prepare-context-convivencia-request';
// Transitional typed ABI; implementation is supplied by the injected server definition.
import { getDefinitionBinding } from '../../../definition-contract/definition-bindings';
export const prepareContextConvivenciaRequest: typeof DefinitionContract.prepareContextConvivenciaRequest =
  getDefinitionBinding(
    'modules/inference/application/prepare-context-convivencia-request',
    'prepareContextConvivenciaRequest',
  );
export type {
  ContextHistoryCandidateInput,
  ContextMemoryCandidateInput,
  PrepareContextConvivenciaRequestInput,
} from '../../../definition-contract/compatibility/modules/inference/application/prepare-context-convivencia-request';
