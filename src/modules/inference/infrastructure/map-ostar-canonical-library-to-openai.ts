import type * as DefinitionContract from '../../../definition-contract/compatibility/modules/inference/infrastructure/map-ostar-canonical-library-to-openai';
// Transitional typed ABI; implementation is supplied by the injected server definition.
import { getDefinitionBinding } from '../../../definition-contract/definition-bindings';
export const mapOstarCanonicalLibraryToOpenAI: typeof DefinitionContract.mapOstarCanonicalLibraryToOpenAI =
  getDefinitionBinding(
    'modules/inference/infrastructure/map-ostar-canonical-library-to-openai',
    'mapOstarCanonicalLibraryToOpenAI',
  );
export type {
  PreparedOstarCanonicalLibraryRequest,
  PreparedOstarCanonicalLibraryOpenAIRequest,
} from '../../../definition-contract/compatibility/modules/inference/infrastructure/map-ostar-canonical-library-to-openai';
