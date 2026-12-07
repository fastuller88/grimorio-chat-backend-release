import type * as DefinitionContract from '../../../../definition-contract/compatibility/modules/inference/application/ostar/recover-ostar-state-metadata';
// Transitional typed ABI; implementation is supplied by the injected server definition.
import { getDefinitionBinding } from '../../../../definition-contract/definition-bindings';
export const recoverOstarStateMetadata: typeof DefinitionContract.recoverOstarStateMetadata =
  getDefinitionBinding(
    'modules/inference/application/ostar/recover-ostar-state-metadata',
    'recoverOstarStateMetadata',
  );
