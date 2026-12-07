import type * as DefinitionContract from '../../../definition-contract/compatibility/modules/inference/infrastructure/map-ostar-historical-kernel-to-openai';
// Transitional typed ABI; implementation is supplied by the injected server definition.
import { getDefinitionBinding } from '../../../definition-contract/definition-bindings';
export const mapOstarHistoricalKernelToOpenAI: typeof DefinitionContract.mapOstarHistoricalKernelToOpenAI =
  getDefinitionBinding(
    'modules/inference/infrastructure/map-ostar-historical-kernel-to-openai',
    'mapOstarHistoricalKernelToOpenAI',
  );
export type {
  PreparedOstarHistoricalKernelRequest,
  PreparedOstarHistoricalKernelOpenAIRequest,
} from '../../../definition-contract/compatibility/modules/inference/infrastructure/map-ostar-historical-kernel-to-openai';
