import type * as DefinitionContract from '../../../definition-contract/compatibility/modules/inference/infrastructure/map-ostar-sabio-organism-to-openai';
// Transitional typed ABI; implementation is supplied by the injected server definition.
import { getDefinitionBinding } from '../../../definition-contract/definition-bindings';
export const mapOstarSabioOrganismToOpenAI: typeof DefinitionContract.mapOstarSabioOrganismToOpenAI =
  getDefinitionBinding(
    'modules/inference/infrastructure/map-ostar-sabio-organism-to-openai',
    'mapOstarSabioOrganismToOpenAI',
  );
export type {
  PreparedOstarSabioOrganismRequest,
  PreparedOstarSabioOrganismOpenAIRequest,
} from '../../../definition-contract/compatibility/modules/inference/infrastructure/map-ostar-sabio-organism-to-openai';
