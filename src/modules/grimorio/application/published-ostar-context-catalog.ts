import type * as DefinitionContract from '../../../definition-contract/compatibility/modules/grimorio/application/published-ostar-context-catalog';
// Transitional typed ABI; implementation is supplied by the injected server definition.
import { getDefinitionBinding } from '../../../definition-contract/definition-bindings';
export const PUBLISHED_OSTAR_CONTEXT_CATALOG: typeof DefinitionContract.PUBLISHED_OSTAR_CONTEXT_CATALOG =
  getDefinitionBinding(
    'modules/grimorio/application/published-ostar-context-catalog',
    'PUBLISHED_OSTAR_CONTEXT_CATALOG',
  );
