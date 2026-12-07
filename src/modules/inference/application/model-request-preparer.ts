import type * as DefinitionContract from '../../../definition-contract/compatibility/modules/inference/application/model-request-preparer';
// Transitional typed ABI; implementation is supplied by the injected server definition.
import { getDefinitionBinding } from '../../../definition-contract/definition-bindings';
export const MODEL_REQUEST_PREPARER: typeof DefinitionContract.MODEL_REQUEST_PREPARER =
  getDefinitionBinding(
    'modules/inference/application/model-request-preparer',
    'MODEL_REQUEST_PREPARER',
  );
export const ConfiguredModelRequestPreparer: typeof DefinitionContract.ConfiguredModelRequestPreparer =
  getDefinitionBinding(
    'modules/inference/application/model-request-preparer',
    'ConfiguredModelRequestPreparer',
  );
export type ConfiguredModelRequestPreparer = DefinitionContract.ConfiguredModelRequestPreparer;
export type {
  InferenceContextPolicy,
  PreparedInferenceRequest,
  ModelRequestPreparationInput,
  ModelRequestPreparer,
} from '../../../definition-contract/compatibility/modules/inference/application/model-request-preparer';
