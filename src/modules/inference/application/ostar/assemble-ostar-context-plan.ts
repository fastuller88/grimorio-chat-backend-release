import type * as DefinitionContract from '../../../../definition-contract/compatibility/modules/inference/application/ostar/assemble-ostar-context-plan';
// Transitional typed ABI; implementation is supplied by the injected server definition.
import { getDefinitionBinding } from '../../../../definition-contract/definition-bindings';
export const assembleOstarContextPlan: typeof DefinitionContract.assembleOstarContextPlan =
  getDefinitionBinding(
    'modules/inference/application/ostar/assemble-ostar-context-plan',
    'assembleOstarContextPlan',
  );
export const serializeOstarContextPlan: typeof DefinitionContract.serializeOstarContextPlan =
  getDefinitionBinding(
    'modules/inference/application/ostar/assemble-ostar-context-plan',
    'serializeOstarContextPlan',
  );
export type { AssembleOstarContextPlanInput } from '../../../../definition-contract/compatibility/modules/inference/application/ostar/assemble-ostar-context-plan';
