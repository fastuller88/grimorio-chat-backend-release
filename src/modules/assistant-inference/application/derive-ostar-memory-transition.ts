import type * as DefinitionContract from '../../../definition-contract/compatibility/modules/assistant-inference/application/derive-ostar-memory-transition';
// Transitional typed ABI; implementation is supplied by the injected server definition.
import { getDefinitionBinding } from '../../../definition-contract/definition-bindings';
export const OSTAR_MEMORY_INTENT_DIAGNOSTIC_REASONS: typeof DefinitionContract.OSTAR_MEMORY_INTENT_DIAGNOSTIC_REASONS =
  getDefinitionBinding(
    'modules/assistant-inference/application/derive-ostar-memory-transition',
    'OSTAR_MEMORY_INTENT_DIAGNOSTIC_REASONS',
  );
export const requiresOstarMemoryTransitionCandidates: typeof DefinitionContract.requiresOstarMemoryTransitionCandidates =
  getDefinitionBinding(
    'modules/assistant-inference/application/derive-ostar-memory-transition',
    'requiresOstarMemoryTransitionCandidates',
  );
export const deriveOstarMemoryTransition: typeof DefinitionContract.deriveOstarMemoryTransition =
  getDefinitionBinding(
    'modules/assistant-inference/application/derive-ostar-memory-transition',
    'deriveOstarMemoryTransition',
  );
export type {
  OstarMemoryIntentDiagnosticReason,
  OstarMemoryIntentDiagnostics,
  DeriveOstarMemoryTransitionResult,
  OstarMemoryTransitionCandidate,
} from '../../../definition-contract/compatibility/modules/assistant-inference/application/derive-ostar-memory-transition';
