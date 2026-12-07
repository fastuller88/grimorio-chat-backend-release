import type * as DefinitionContract from '../../../../definition-contract/compatibility/modules/inference/application/ostar/prepare-ostar-context';
// Transitional typed ABI; implementation is supplied by the injected server definition.
import { getDefinitionBinding } from '../../../../definition-contract/definition-bindings';
export const serializeOstarContextPlan: typeof DefinitionContract.serializeOstarContextPlan =
  getDefinitionBinding(
    'modules/inference/application/ostar/prepare-ostar-context',
    'serializeOstarContextPlan',
  );
export const filterOstarContextCandidates: typeof DefinitionContract.filterOstarContextCandidates =
  getDefinitionBinding(
    'modules/inference/application/ostar/prepare-ostar-context',
    'filterOstarContextCandidates',
  );
export const StaticOstarOrdinaryContextSelector: typeof DefinitionContract.StaticOstarOrdinaryContextSelector =
  getDefinitionBinding(
    'modules/inference/application/ostar/prepare-ostar-context',
    'StaticOstarOrdinaryContextSelector',
  );
export const routeOstarContextCommand: typeof DefinitionContract.routeOstarContextCommand =
  getDefinitionBinding(
    'modules/inference/application/ostar/prepare-ostar-context',
    'routeOstarContextCommand',
  );
export const prepareOstarContext: typeof DefinitionContract.prepareOstarContext =
  getDefinitionBinding(
    'modules/inference/application/ostar/prepare-ostar-context',
    'prepareOstarContext',
  );
