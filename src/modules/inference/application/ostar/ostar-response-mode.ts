import type * as DefinitionContract from '../../../../definition-contract/compatibility/modules/inference/application/ostar/ostar-response-mode';
// Transitional typed ABI; implementation is supplied by the injected server definition.
import { getDefinitionBinding } from '../../../../definition-contract/definition-bindings';
export const OSTAR_RESPONSE_MODE_GUIDANCE: typeof DefinitionContract.OSTAR_RESPONSE_MODE_GUIDANCE =
  getDefinitionBinding(
    'modules/inference/application/ostar/ostar-response-mode',
    'OSTAR_RESPONSE_MODE_GUIDANCE',
  );
export const classifyOstarResponseMode: typeof DefinitionContract.classifyOstarResponseMode =
  getDefinitionBinding(
    'modules/inference/application/ostar/ostar-response-mode',
    'classifyOstarResponseMode',
  );
