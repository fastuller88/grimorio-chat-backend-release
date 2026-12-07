import type * as DefinitionContract from '../../../../definition-contract/compatibility/modules/memory/evolution/domain/living-memory';
// Transitional typed ABI; implementation is supplied by the injected server definition.
import { getDefinitionBinding } from '../../../../definition-contract/definition-bindings';
export const LIVING_MEMORY_SCHEMA_VERSION: typeof DefinitionContract.LIVING_MEMORY_SCHEMA_VERSION =
  getDefinitionBinding(
    'modules/memory/evolution/domain/living-memory',
    'LIVING_MEMORY_SCHEMA_VERSION',
  );
export const livingMemoryKinds: typeof DefinitionContract.livingMemoryKinds = getDefinitionBinding(
  'modules/memory/evolution/domain/living-memory',
  'livingMemoryKinds',
);
export const livingMemoryFacetKinds: typeof DefinitionContract.livingMemoryFacetKinds =
  getDefinitionBinding('modules/memory/evolution/domain/living-memory', 'livingMemoryFacetKinds');
export const livingMemoryValidationReasons: typeof DefinitionContract.livingMemoryValidationReasons =
  getDefinitionBinding(
    'modules/memory/evolution/domain/living-memory',
    'livingMemoryValidationReasons',
  );
export const validateLivingMemoryAssessment: typeof DefinitionContract.validateLivingMemoryAssessment =
  getDefinitionBinding(
    'modules/memory/evolution/domain/living-memory',
    'validateLivingMemoryAssessment',
  );
export type {
  LivingMemoryKind,
  LivingMemoryFacetKind,
  LivingMemoryAttribution,
  LivingMemoryAuthority,
  LivingMemoryDisposition,
  LivingMemoryTemporalScope,
  LivingMemorySensitivity,
  LivingMemoryEvidenceRef,
  LivingMemoryFacet,
  LivingMemoryCandidate,
  LivingMemoryAssessment,
  LivingMemoryValidationReason,
  LivingMemoryValidationResult,
} from '../../../../definition-contract/compatibility/modules/memory/evolution/domain/living-memory';
