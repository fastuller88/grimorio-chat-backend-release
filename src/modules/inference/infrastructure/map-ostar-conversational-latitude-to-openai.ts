import type * as DefinitionContract from '../../../definition-contract/compatibility/modules/inference/infrastructure/map-ostar-conversational-latitude-to-openai';
// Transitional typed ABI; implementation is supplied by the injected server definition.
import { getDefinitionBinding } from '../../../definition-contract/definition-bindings';
export const mapOstarConversationalLatitudeToOpenAI: typeof DefinitionContract.mapOstarConversationalLatitudeToOpenAI =
  getDefinitionBinding(
    'modules/inference/infrastructure/map-ostar-conversational-latitude-to-openai',
    'mapOstarConversationalLatitudeToOpenAI',
  );
export type { PreparedOstarConversationalLatitudeRequest } from '../../../definition-contract/compatibility/modules/inference/infrastructure/map-ostar-conversational-latitude-to-openai';
