import type * as DefinitionContract from '../../../../definition-contract/compatibility/modules/inference/application/ostar/handle-ostar-context-route';
// Transitional typed ABI; implementation is supplied by the injected server definition.
import { getDefinitionBinding } from '../../../../definition-contract/definition-bindings';
export const StaticOstarOrdinaryContextSelector: typeof DefinitionContract.StaticOstarOrdinaryContextSelector =
  getDefinitionBinding(
    'modules/inference/application/ostar/handle-ostar-context-route',
    'StaticOstarOrdinaryContextSelector',
  );
export type StaticOstarOrdinaryContextSelector =
  DefinitionContract.StaticOstarOrdinaryContextSelector;
export const handleOstarContextRoute: typeof DefinitionContract.handleOstarContextRoute =
  getDefinitionBinding(
    'modules/inference/application/ostar/handle-ostar-context-route',
    'handleOstarContextRoute',
  );
export const validateOstarSelectedRecords: typeof DefinitionContract.validateOstarSelectedRecords =
  getDefinitionBinding(
    'modules/inference/application/ostar/handle-ostar-context-route',
    'validateOstarSelectedRecords',
  );
export type { OstarRouteHandlerResult } from '../../../../definition-contract/compatibility/modules/inference/application/ostar/handle-ostar-context-route';
