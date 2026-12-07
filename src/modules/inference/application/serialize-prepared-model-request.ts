import type * as DefinitionContract from '../../../definition-contract/compatibility/modules/inference/application/serialize-prepared-model-request';
// Transitional typed ABI; implementation is supplied by the injected server definition.
import { getDefinitionBinding } from '../../../definition-contract/definition-bindings';
export const serializePreparedModelRequest: typeof DefinitionContract.serializePreparedModelRequest =
  getDefinitionBinding(
    'modules/inference/application/serialize-prepared-model-request',
    'serializePreparedModelRequest',
  );
export const serializeCanonicalModelRequest: typeof DefinitionContract.serializeCanonicalModelRequest =
  getDefinitionBinding(
    'modules/inference/application/serialize-prepared-model-request',
    'serializeCanonicalModelRequest',
  );
