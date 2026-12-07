import type * as DefinitionContract from '../../../../definition-contract/compatibility/modules/inference/application/lineage/evolve-organic-lineage';
// Transitional typed ABI; implementation is supplied by the injected server definition.
import { getDefinitionBinding } from '../../../../definition-contract/definition-bindings';
export const evolveOrganicLineage: typeof DefinitionContract.evolveOrganicLineage =
  getDefinitionBinding(
    'modules/inference/application/lineage/evolve-organic-lineage',
    'evolveOrganicLineage',
  );
export type {
  OrganicLineageSignalKind,
  OrganicLineageSignal,
  OrganicLineageDisposition,
  OrganicLineageEvolution,
} from '../../../../definition-contract/compatibility/modules/inference/application/lineage/evolve-organic-lineage';
