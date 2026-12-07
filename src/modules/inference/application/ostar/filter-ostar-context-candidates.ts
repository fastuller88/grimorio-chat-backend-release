import type * as DefinitionContract from '../../../../definition-contract/compatibility/modules/inference/application/ostar/filter-ostar-context-candidates';
// Transitional typed ABI; implementation is supplied by the injected server definition.
import { getDefinitionBinding } from '../../../../definition-contract/definition-bindings';
export const filterOstarContextCandidates: typeof DefinitionContract.filterOstarContextCandidates =
  getDefinitionBinding(
    'modules/inference/application/ostar/filter-ostar-context-candidates',
    'filterOstarContextCandidates',
  );
export const compareOstarExclusion: typeof DefinitionContract.compareOstarExclusion =
  getDefinitionBinding(
    'modules/inference/application/ostar/filter-ostar-context-candidates',
    'compareOstarExclusion',
  );
export type { OstarFilteredContextCandidates } from '../../../../definition-contract/compatibility/modules/inference/application/ostar/filter-ostar-context-candidates';
