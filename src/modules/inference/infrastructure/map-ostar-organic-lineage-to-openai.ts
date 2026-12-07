import type * as DefinitionContract from '../../../definition-contract/compatibility/modules/inference/infrastructure/map-ostar-organic-lineage-to-openai';
// Transitional typed ABI; implementation is supplied by the injected server definition.
import { getDefinitionBinding } from '../../../definition-contract/definition-bindings';
export const mapOstarOrganicLineageToOpenAI: typeof DefinitionContract.mapOstarOrganicLineageToOpenAI =
  getDefinitionBinding(
    'modules/inference/infrastructure/map-ostar-organic-lineage-to-openai',
    'mapOstarOrganicLineageToOpenAI',
  );
export const guidanceAppendix: typeof DefinitionContract.guidanceAppendix = getDefinitionBinding(
  'modules/inference/infrastructure/map-ostar-organic-lineage-to-openai',
  'guidanceAppendix',
);
export type { PreparedOstarOrganicLineageRequest } from '../../../definition-contract/compatibility/modules/inference/infrastructure/map-ostar-organic-lineage-to-openai';
