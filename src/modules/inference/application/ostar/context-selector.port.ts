import type * as DefinitionContract from '../../../../definition-contract/compatibility/modules/inference/application/ostar/context-selector.port';
// Transitional typed ABI; implementation is supplied by the injected server definition.
import { getDefinitionBinding } from '../../../../definition-contract/definition-bindings';
export const OSTAR_ORDINARY_CONTEXT_SELECTOR: typeof DefinitionContract.OSTAR_ORDINARY_CONTEXT_SELECTOR =
  getDefinitionBinding(
    'modules/inference/application/ostar/context-selector.port',
    'OSTAR_ORDINARY_CONTEXT_SELECTOR',
  );
export const CANONICAL_LIBRARY_CONTEXT_SELECTOR: typeof DefinitionContract.CANONICAL_LIBRARY_CONTEXT_SELECTOR =
  getDefinitionBinding(
    'modules/inference/application/ostar/context-selector.port',
    'CANONICAL_LIBRARY_CONTEXT_SELECTOR',
  );
export const DeterministicFakeContextSelector: typeof DefinitionContract.DeterministicFakeContextSelector =
  getDefinitionBinding(
    'modules/inference/application/ostar/context-selector.port',
    'DeterministicFakeContextSelector',
  );
export type DeterministicFakeContextSelector = DefinitionContract.DeterministicFakeContextSelector;
export type {
  ContextSelectorCandidate,
  ContextSelectorInput,
  ContextSelectorDecision,
  ContextSelectorPort,
} from '../../../../definition-contract/compatibility/modules/inference/application/ostar/context-selector.port';
