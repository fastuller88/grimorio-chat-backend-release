import type * as DefinitionContract from '../../../definition-contract/compatibility/modules/assistant-inference/application/derive-ostar-document-intent';
// Transitional typed ABI; implementation is supplied by the injected server definition.
import { getDefinitionBinding } from '../../../definition-contract/definition-bindings';
export const deriveOstarDocumentIntent: typeof DefinitionContract.deriveOstarDocumentIntent =
  getDefinitionBinding(
    'modules/assistant-inference/application/derive-ostar-document-intent',
    'deriveOstarDocumentIntent',
  );
export type {
  OstarDocumentIntentDiagnosticReason,
  OstarDocumentIntentDiagnostics,
  OstarDerivedDocumentIntent,
} from '../../../definition-contract/compatibility/modules/assistant-inference/application/derive-ostar-document-intent';
