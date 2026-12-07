import type * as DefinitionContract from '../../../definition-contract/compatibility/modules/inference/application/prepare-sabio-minimal-principles-request';
// Transitional typed ABI; implementation is supplied by the injected server definition.
import { getDefinitionBinding } from '../../../definition-contract/definition-bindings';
export const prepareSabioMinimalPrinciplesRequest: typeof DefinitionContract.prepareSabioMinimalPrinciplesRequest =
  getDefinitionBinding(
    'modules/inference/application/prepare-sabio-minimal-principles-request',
    'prepareSabioMinimalPrinciplesRequest',
  );
export type { PrepareSabioMinimalPrinciplesRequestInput } from '../../../definition-contract/compatibility/modules/inference/application/prepare-sabio-minimal-principles-request';
