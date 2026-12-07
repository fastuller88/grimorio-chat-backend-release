import type * as DefinitionContract from '../../../definition-contract/compatibility/modules/inference/application/sabio-core-context-policy';
// Transitional typed ABI; implementation is supplied by the injected server definition.
import { getDefinitionBinding } from '../../../definition-contract/definition-bindings';
export const SABIO_CORE_CONTEXT_POLICY_ID: typeof DefinitionContract.SABIO_CORE_CONTEXT_POLICY_ID =
  getDefinitionBinding(
    'modules/inference/application/sabio-core-context-policy',
    'SABIO_CORE_CONTEXT_POLICY_ID',
  );
export const SABIO_CORE_CONTEXT_POLICY_VERSION: typeof DefinitionContract.SABIO_CORE_CONTEXT_POLICY_VERSION =
  getDefinitionBinding(
    'modules/inference/application/sabio-core-context-policy',
    'SABIO_CORE_CONTEXT_POLICY_VERSION',
  );
export const SABIO_CORE_CONTEXT_POLICY_CONTENT: typeof DefinitionContract.SABIO_CORE_CONTEXT_POLICY_CONTENT =
  getDefinitionBinding(
    'modules/inference/application/sabio-core-context-policy',
    'SABIO_CORE_CONTEXT_POLICY_CONTENT',
  );
