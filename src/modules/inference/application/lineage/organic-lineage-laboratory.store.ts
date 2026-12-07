import type * as DefinitionContract from '../../../../definition-contract/compatibility/modules/inference/application/lineage/organic-lineage-laboratory.store';
// Transitional typed ABI; implementation is supplied by the injected server definition.
import { getDefinitionBinding } from '../../../../definition-contract/definition-bindings';
export const ORGANIC_LINEAGE_STORE: typeof DefinitionContract.ORGANIC_LINEAGE_STORE =
  getDefinitionBinding(
    'modules/inference/application/lineage/organic-lineage-laboratory.store',
    'ORGANIC_LINEAGE_STORE',
  );
export const OrganicLineageLaboratoryStore: typeof DefinitionContract.OrganicLineageLaboratoryStore =
  getDefinitionBinding(
    'modules/inference/application/lineage/organic-lineage-laboratory.store',
    'OrganicLineageLaboratoryStore',
  );
export type OrganicLineageLaboratoryStore = DefinitionContract.OrganicLineageLaboratoryStore;
export type {
  OrganicLineageLaboratorySnapshot,
  OrganicLineageStorePort,
} from '../../../../definition-contract/compatibility/modules/inference/application/lineage/organic-lineage-laboratory.store';
