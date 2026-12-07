import type * as DefinitionContract from '../../../../definition-contract/compatibility/modules/inference/application/ostar/resolve-ostar-shared-reference';
// Transitional typed ABI; implementation is supplied by the injected server definition.
import { getDefinitionBinding } from '../../../../definition-contract/definition-bindings';
export const resolveOstarSharedReference: typeof DefinitionContract.resolveOstarSharedReference =
  getDefinitionBinding(
    'modules/inference/application/ostar/resolve-ostar-shared-reference',
    'resolveOstarSharedReference',
  );
export const normalizeOstarReferent: typeof DefinitionContract.normalizeOstarReferent =
  getDefinitionBinding(
    'modules/inference/application/ostar/resolve-ostar-shared-reference',
    'normalizeOstarReferent',
  );
