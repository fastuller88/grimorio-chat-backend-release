import type * as DefinitionContract from '../../../../definition-contract/compatibility/modules/inference/application/ostar/provider-neutral-ostar-context-selector';
// Transitional typed ABI; implementation is supplied by the injected server definition.
import { getDefinitionBinding } from '../../../../definition-contract/definition-bindings';
export const ProviderNeutralOstarContextSelector: typeof DefinitionContract.ProviderNeutralOstarContextSelector =
  getDefinitionBinding(
    'modules/inference/application/ostar/provider-neutral-ostar-context-selector',
    'ProviderNeutralOstarContextSelector',
  );
export type ProviderNeutralOstarContextSelector =
  DefinitionContract.ProviderNeutralOstarContextSelector;
export const OSTAR_SELECTOR_MODELS: typeof DefinitionContract.OSTAR_SELECTOR_MODELS =
  getDefinitionBinding(
    'modules/inference/application/ostar/provider-neutral-ostar-context-selector',
    'OSTAR_SELECTOR_MODELS',
  );
