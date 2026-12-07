import type * as DefinitionContract from '../../../definition-contract/compatibility/modules/inference/application/prepare-sabio-sufficiency-request';
// Transitional typed ABI; implementation is supplied by the injected server definition.
import { getDefinitionBinding } from '../../../definition-contract/definition-bindings';
export const prepareSabioSufficiencyRequest: typeof DefinitionContract.prepareSabioSufficiencyRequest =
  getDefinitionBinding(
    'modules/inference/application/prepare-sabio-sufficiency-request',
    'prepareSabioSufficiencyRequest',
  );
export type { PrepareSabioSufficiencyRequestInput } from '../../../definition-contract/compatibility/modules/inference/application/prepare-sabio-sufficiency-request';
