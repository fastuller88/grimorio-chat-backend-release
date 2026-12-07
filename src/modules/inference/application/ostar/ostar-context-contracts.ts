import type * as DefinitionContract from '../../../../definition-contract/compatibility/modules/inference/application/ostar/ostar-context-contracts';
// Transitional typed ABI; implementation is supplied by the injected server definition.
import { getDefinitionBinding } from '../../../../definition-contract/definition-bindings';
export const OSTAR_CONTEXT_ROUTES: typeof DefinitionContract.OSTAR_CONTEXT_ROUTES =
  getDefinitionBinding(
    'modules/inference/application/ostar/ostar-context-contracts',
    'OSTAR_CONTEXT_ROUTES',
  );
export const OSTAR_CONTEXT_LAYERS: typeof DefinitionContract.OSTAR_CONTEXT_LAYERS =
  getDefinitionBinding(
    'modules/inference/application/ostar/ostar-context-contracts',
    'OSTAR_CONTEXT_LAYERS',
  );
export const OSTAR_CONTEXT_RECORD_STATUSES: typeof DefinitionContract.OSTAR_CONTEXT_RECORD_STATUSES =
  getDefinitionBinding(
    'modules/inference/application/ostar/ostar-context-contracts',
    'OSTAR_CONTEXT_RECORD_STATUSES',
  );
export const OSTAR_RESPONSE_MODES: typeof DefinitionContract.OSTAR_RESPONSE_MODES =
  getDefinitionBinding(
    'modules/inference/application/ostar/ostar-context-contracts',
    'OSTAR_RESPONSE_MODES',
  );
export type {
  OstarContextRoute,
  OstarContextLayer,
  OstarContextRecordStatus,
  OstarDocumentTrust,
  OstarSourceTurnPurpose,
  OstarPendingEventType,
  OstarExclusionReason,
  OstarSelectionDiagnosticReason,
  OstarResponseMode,
  OstarGenerationGateReason,
  OstarCurrentTurn,
  OstarSourceTurnCandidate,
  OstarLocalReference,
  OstarContextRecord,
  OstarTransitionSignal,
  OstarRepairSignal,
  OstarSharedWorldInvitationSignal,
  OstarExplicitDocumentSignal,
  OstarExternalResearchSignal,
  OstarContextSignals,
  OstarSelectorLimits,
  OstarContextCommand,
  OstarCanonicalBase,
  OstarOrdinarySelectorInput,
  OstarOrdinarySelectorResult,
  OstarOrdinaryContextSelector,
  OstarPreparedSourceTurn,
  OstarPreparedContextRecord,
  OstarPendingContextEvent,
  OstarGenerationGate,
  OstarContextSelectionDiagnostics,
  OstarContextPlan,
} from '../../../../definition-contract/compatibility/modules/inference/application/ostar/ostar-context-contracts';
