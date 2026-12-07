import type * as DefinitionContract from '../../../definition-contract/compatibility/modules/inference/infrastructure/openai-organic-lineage-observer';
// Transitional typed ABI; implementation is supplied by the injected server definition.
import { getDefinitionBinding } from '../../../definition-contract/definition-bindings';
export const OpenAIOrganicLineageObserver: typeof DefinitionContract.OpenAIOrganicLineageObserver =
  getDefinitionBinding(
    'modules/inference/infrastructure/openai-organic-lineage-observer',
    'OpenAIOrganicLineageObserver',
  );
export type OpenAIOrganicLineageObserver = DefinitionContract.OpenAIOrganicLineageObserver;
export const UnavailableOrganicLineageObserver: typeof DefinitionContract.UnavailableOrganicLineageObserver =
  getDefinitionBinding(
    'modules/inference/infrastructure/openai-organic-lineage-observer',
    'UnavailableOrganicLineageObserver',
  );
export type UnavailableOrganicLineageObserver =
  DefinitionContract.UnavailableOrganicLineageObserver;
export type { OrganicLineageObserverResponsesClient } from '../../../definition-contract/compatibility/modules/inference/infrastructure/openai-organic-lineage-observer';
