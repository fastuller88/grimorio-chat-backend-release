import type * as DefinitionContract from '../../../../definition-contract/compatibility/modules/inference/application/ostar/classify-ostar-context-relevance';
// Transitional typed ABI; implementation is supplied by the injected server definition.
import { getDefinitionBinding } from '../../../../definition-contract/definition-bindings';
export const classifyOstarCandidateRelevance: typeof DefinitionContract.classifyOstarCandidateRelevance =
  getDefinitionBinding(
    'modules/inference/application/ostar/classify-ostar-context-relevance',
    'classifyOstarCandidateRelevance',
  );
export const hasOstarLocalContinuationCue: typeof DefinitionContract.hasOstarLocalContinuationCue =
  getDefinitionBinding(
    'modules/inference/application/ostar/classify-ostar-context-relevance',
    'hasOstarLocalContinuationCue',
  );
export const classifyOstarDocumentEligibility: typeof DefinitionContract.classifyOstarDocumentEligibility =
  getDefinitionBinding(
    'modules/inference/application/ostar/classify-ostar-context-relevance',
    'classifyOstarDocumentEligibility',
  );
export const classifyOstarHistorySemanticType: typeof DefinitionContract.classifyOstarHistorySemanticType =
  getDefinitionBinding(
    'modules/inference/application/ostar/classify-ostar-context-relevance',
    'classifyOstarHistorySemanticType',
  );
export type { OstarCandidateRelevance } from '../../../../definition-contract/compatibility/modules/inference/application/ostar/classify-ostar-context-relevance';
