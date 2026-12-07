import type * as DefinitionContract from '../../../../definition-contract/compatibility/modules/inference/application/lineage/prepare-organic-lineage-guidance';
// Transitional typed ABI; implementation is supplied by the injected server definition.
import { getDefinitionBinding } from '../../../../definition-contract/definition-bindings';
export const prepareOrganicLineageGuidance: typeof DefinitionContract.prepareOrganicLineageGuidance =
  getDefinitionBinding(
    'modules/inference/application/lineage/prepare-organic-lineage-guidance',
    'prepareOrganicLineageGuidance',
  );
export type {
  OrganicLineageTurnKind,
  OrganicLineageGuidance,
} from '../../../../definition-contract/compatibility/modules/inference/application/lineage/prepare-organic-lineage-guidance';
