import type * as DefinitionContract from '../../../definition-contract/compatibility/modules/inference/infrastructure/map-ostar-context-plan-to-openai';
// Transitional typed ABI; implementation is supplied by the injected server definition.
import { getDefinitionBinding } from '../../../definition-contract/definition-bindings';
export const mapOstarContextPlanToOpenAI: typeof DefinitionContract.mapOstarContextPlanToOpenAI =
  getDefinitionBinding(
    'modules/inference/infrastructure/map-ostar-context-plan-to-openai',
    'mapOstarContextPlanToOpenAI',
  );
export type { PreparedOstarOpenAIRequest } from '../../../definition-contract/compatibility/modules/inference/infrastructure/map-ostar-context-plan-to-openai';
