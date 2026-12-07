import type * as DefinitionContract from '../../../definition-contract/compatibility/modules/inference/application/prepare-model-request';
// Transitional typed ABI; implementation is supplied by the injected server definition.
import { getDefinitionBinding } from '../../../definition-contract/definition-bindings';
export const prepareModelRequest: typeof DefinitionContract.prepareModelRequest =
  getDefinitionBinding(
    'modules/inference/application/prepare-model-request',
    'prepareModelRequest',
  );
export type {
  PrepareModelRequestInput,
  PrepareHistoryMessageInput,
} from '../../../definition-contract/compatibility/modules/inference/application/prepare-model-request';
