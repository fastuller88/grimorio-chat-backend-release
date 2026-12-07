import type * as DefinitionContract from '../../../../definition-contract/compatibility/modules/memory/evolution/domain/memory-evolution';
// Transitional typed ABI; implementation is supplied by the injected server definition.
import { getDefinitionBinding } from '../../../../definition-contract/definition-bindings';
export const memoryKinds: typeof DefinitionContract.memoryKinds = getDefinitionBinding(
  'modules/memory/evolution/domain/memory-evolution',
  'memoryKinds',
);
export type {
  EvolutionMemoryKind,
  MemoryEvolutionMode,
  MemoryScope,
  MemoryEvidenceRef,
  RelatedMemoryCandidate,
  RelatedMemoryActionHint,
  RelatedMemorySelectionInput,
  RelatedMemorySelectionResult,
  MemoryEpisodeInput,
  MemoryProposalAction,
  MemoryProposal,
  MemoryCuratorResult,
  MemoryCuratorRuntimeMetadata,
  ValidatedMemoryDecision,
  EvolutionMemoryCandidate,
  LivingMemoryCandidateMetadata,
  MemoryPlanExecutionResult,
} from '../../../../definition-contract/compatibility/modules/memory/evolution/domain/memory-evolution';
