import type * as DefinitionContract from '../../../definition-contract/compatibility/modules/inference/application/prepare-sabio-core-candidate-request';
// Transitional typed ABI; implementation is supplied by the injected server definition.
import { getDefinitionBinding } from '../../../definition-contract/definition-bindings';
export const prepareSabioCoreCandidateRequest: typeof DefinitionContract.prepareSabioCoreCandidateRequest =
  getDefinitionBinding(
    'modules/inference/application/prepare-sabio-core-candidate-request',
    'prepareSabioCoreCandidateRequest',
  );
export type { PrepareSabioCoreCandidateRequestInput } from '../../../definition-contract/compatibility/modules/inference/application/prepare-sabio-core-candidate-request';
