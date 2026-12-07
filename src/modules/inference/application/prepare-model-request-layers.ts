import type * as DefinitionContract from '../../../definition-contract/compatibility/modules/inference/application/prepare-model-request-layers';
// Transitional typed ABI; implementation is supplied by the injected server definition.
import { getDefinitionBinding } from '../../../definition-contract/definition-bindings';
export const prepareModelRequestLayers: typeof DefinitionContract.prepareModelRequestLayers =
  getDefinitionBinding(
    'modules/inference/application/prepare-model-request-layers',
    'prepareModelRequestLayers',
  );
export type {
  PrepareHistoryMessageInput,
  PrepareModelRequestLayersInput,
  PreparedModelRequestLayers,
} from '../../../definition-contract/compatibility/modules/inference/application/prepare-model-request-layers';
