import type * as DefinitionContract from '../../../../definition-contract/compatibility/modules/inference/application/ostar/route-ostar-context-command';
// Transitional typed ABI; implementation is supplied by the injected server definition.
import { getDefinitionBinding } from '../../../../definition-contract/definition-bindings';
export const routeOstarContextCommand: typeof DefinitionContract.routeOstarContextCommand =
  getDefinitionBinding(
    'modules/inference/application/ostar/route-ostar-context-command',
    'routeOstarContextCommand',
  );
export const resolveOstarContextRoute: typeof DefinitionContract.resolveOstarContextRoute =
  getDefinitionBinding(
    'modules/inference/application/ostar/route-ostar-context-command',
    'resolveOstarContextRoute',
  );
