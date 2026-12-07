import type * as DefinitionContract from '../../../../definition-contract/compatibility/modules/inference/application/ostar/resolve-ostar-local-references';
// Transitional typed ABI; implementation is supplied by the injected server definition.
import { getDefinitionBinding } from '../../../../definition-contract/definition-bindings';
export const resolveOstarLocalReferences: typeof DefinitionContract.resolveOstarLocalReferences =
  getDefinitionBinding(
    'modules/inference/application/ostar/resolve-ostar-local-references',
    'resolveOstarLocalReferences',
  );
export const validateOstarSourceTurns: typeof DefinitionContract.validateOstarSourceTurns =
  getDefinitionBinding(
    'modules/inference/application/ostar/resolve-ostar-local-references',
    'validateOstarSourceTurns',
  );
export type { OstarLocalResolution } from '../../../../definition-contract/compatibility/modules/inference/application/ostar/resolve-ostar-local-references';
