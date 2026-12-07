import type { ApprovedGrimorioContextDocument } from '../../grimorio/application/ports/approved-grimorio-context.port';
import type { OstarExplicitDocumentSignal } from '../../inference/application/ostar/ostar-context-contracts';
export type OstarDocumentIntentDiagnosticReason =
  | 'provided_document_signal_preserved'
  | 'no_explicit_document_request'
  | 'no_document_target'
  | 'ambiguous_document_target'
  | 'explicit_document_request_detected'
  | 'unique_document_target_resolved';
export interface OstarDocumentIntentDiagnostics {
  readonly reasons: readonly OstarDocumentIntentDiagnosticReason[];
  readonly candidateCount: number;
  readonly targetCount: number;
}
export interface OstarDerivedDocumentIntent {
  readonly signal?: OstarExplicitDocumentSignal;
  readonly diagnostics: OstarDocumentIntentDiagnostics;
}
export declare function deriveOstarDocumentIntent(input: {
  readonly currentMessage: string;
  readonly documents: readonly ApprovedGrimorioContextDocument[];
  readonly providedSignal?: OstarExplicitDocumentSignal;
}): OstarDerivedDocumentIntent;
