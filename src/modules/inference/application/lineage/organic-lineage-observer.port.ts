import type * as DefinitionContract from '../../../../definition-contract/compatibility/modules/inference/application/lineage/organic-lineage-observer.port';
// Transitional typed ABI; implementation is supplied by the injected server definition.
import { getDefinitionBinding } from '../../../../definition-contract/definition-bindings';
export const ORGANIC_LINEAGE_OBSERVER: typeof DefinitionContract.ORGANIC_LINEAGE_OBSERVER =
  getDefinitionBinding(
    'modules/inference/application/lineage/organic-lineage-observer.port',
    'ORGANIC_LINEAGE_OBSERVER',
  );
export type {
  OrganicLineageObserverTurn,
  OrganicLineageObservationDecision,
  OrganicLineageObserverPort,
} from '../../../../definition-contract/compatibility/modules/inference/application/lineage/organic-lineage-observer.port';
