import type * as DefinitionContract from '../../../definition-contract/compatibility/modules/inference/infrastructure/map-prepared-request-to-openai';
// Transitional typed ABI; implementation is supplied by the injected server definition.
import { getDefinitionBinding } from '../../../definition-contract/definition-bindings';
export const mapPreparedRequestToOpenAI: typeof DefinitionContract.mapPreparedRequestToOpenAI =
  getDefinitionBinding(
    'modules/inference/infrastructure/map-prepared-request-to-openai',
    'mapPreparedRequestToOpenAI',
  );
export type { PreparedOpenAIRequestContent } from '../../../definition-contract/compatibility/modules/inference/infrastructure/map-prepared-request-to-openai';
