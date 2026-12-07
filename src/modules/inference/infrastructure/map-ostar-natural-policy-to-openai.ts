import type * as DefinitionContract from '../../../definition-contract/compatibility/modules/inference/infrastructure/map-ostar-natural-policy-to-openai';
// Transitional typed ABI; implementation is supplied by the injected server definition.
import { getDefinitionBinding } from '../../../definition-contract/definition-bindings';
export const mapOstarNaturalPolicyToOpenAI: typeof DefinitionContract.mapOstarNaturalPolicyToOpenAI =
  getDefinitionBinding(
    'modules/inference/infrastructure/map-ostar-natural-policy-to-openai',
    'mapOstarNaturalPolicyToOpenAI',
  );
export type { PreparedOstarNaturalPolicyRequest } from '../../../definition-contract/compatibility/modules/inference/infrastructure/map-ostar-natural-policy-to-openai';
