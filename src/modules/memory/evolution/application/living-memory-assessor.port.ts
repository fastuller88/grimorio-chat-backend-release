import type * as DefinitionContract from '../../../../definition-contract/compatibility/modules/memory/evolution/application/living-memory-assessor.port';
// Transitional typed ABI; implementation is supplied by the injected server definition.
import { getDefinitionBinding } from '../../../../definition-contract/definition-bindings';
export const LIVING_MEMORY_ASSESSOR: typeof DefinitionContract.LIVING_MEMORY_ASSESSOR =
  getDefinitionBinding(
    'modules/memory/evolution/application/living-memory-assessor.port',
    'LIVING_MEMORY_ASSESSOR',
  );
export const LIVING_MEMORY_MICROEPISODE_SCHEMA_VERSION: typeof DefinitionContract.LIVING_MEMORY_MICROEPISODE_SCHEMA_VERSION =
  getDefinitionBinding(
    'modules/memory/evolution/application/living-memory-assessor.port',
    'LIVING_MEMORY_MICROEPISODE_SCHEMA_VERSION',
  );
export type {
  LivingMemoryEvidenceLabel,
  LivingMemoryAssessorMessage,
  LivingMemoryAssessorInput,
  LivingMemoryAssessorFacet,
  LivingMemoryAssessorCandidate,
  LivingMemoryAssessorResult,
  LivingMemoryAssessorRuntimeMetadata,
  LivingMemoryAssessorExecutionResult,
  LivingMemoryAssessorPort,
} from '../../../../definition-contract/compatibility/modules/memory/evolution/application/living-memory-assessor.port';
