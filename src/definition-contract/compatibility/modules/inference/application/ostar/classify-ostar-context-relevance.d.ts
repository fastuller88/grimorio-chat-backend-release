import type {
  OstarContextCommand,
  OstarContextRecord,
  OstarSelectionDiagnosticReason,
} from './ostar-context-contracts';
export interface OstarCandidateRelevance {
  readonly materiallyRelevant: boolean;
  readonly reason: OstarSelectionDiagnosticReason | 'selected_materially_relevant';
}
export declare function classifyOstarCandidateRelevance(
  command: OstarContextCommand,
  candidate: OstarContextRecord,
): OstarCandidateRelevance;
export declare function hasOstarLocalContinuationCue(currentUserMessage: string): boolean;
export declare function classifyOstarDocumentEligibility(
  currentUserMessage: string,
  candidate: OstarContextRecord,
): OstarCandidateRelevance;
export declare function classifyOstarHistorySemanticType(
  role: 'user' | 'assistant',
  content: string,
): NonNullable<OstarContextRecord['semanticType']>;
