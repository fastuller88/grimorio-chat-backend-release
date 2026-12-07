import type * as DefinitionContract from '../../../../definition-contract/compatibility/modules/inference/application/ostar/ostar-context-validation';
// Transitional typed ABI; implementation is supplied by the injected server definition.
import { getDefinitionBinding } from '../../../../definition-contract/definition-bindings';
export const validateOstarContextCommand: typeof DefinitionContract.validateOstarContextCommand =
  getDefinitionBinding(
    'modules/inference/application/ostar/ostar-context-validation',
    'validateOstarContextCommand',
  );
export const requireOstarText: typeof DefinitionContract.requireOstarText = getDefinitionBinding(
  'modules/inference/application/ostar/ostar-context-validation',
  'requireOstarText',
);
