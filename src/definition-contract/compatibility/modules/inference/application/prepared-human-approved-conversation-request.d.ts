import type {
  PreparedMessage,
  PreparedReferenceBlock,
  ResponseMode,
} from './prepared-model-request';
export type PersonalMemoryKind =
  'confirmed_fact' | 'confirmed_preference' | 'episodic' | 'symbolic' | 'unconfirmed_inference';
export type PersonalMemoryStatus = 'candidate' | 'confirmed' | 'corrected' | 'deleted' | 'stale';
export interface PreparedPersonalMemory {
  readonly id: string;
  readonly ownerId: string;
  readonly kind: PersonalMemoryKind;
  readonly content: string;
  readonly status: 'confirmed' | 'corrected';
  readonly confidence: number;
  readonly sourceMessageIds: readonly string[];
  readonly version: number;
}
export interface PreparedHumanApprovedConversationInstruction {
  readonly kind: 'conversation_policy';
  readonly authority: 'application';
  readonly content: string;
}
export interface PreparedSelectionExclusion {
  readonly id: string;
  readonly reason: string;
}
export interface PreparedSelectionDiagnostics {
  readonly candidateCount: number;
  readonly selectedIds: readonly string[];
  readonly excluded: readonly PreparedSelectionExclusion[];
}
export interface PreparedHumanApprovedConversationRequest {
  readonly contextPolicy: {
    readonly id: 'minimal-conversation-policy';
    readonly version: string;
    readonly contentHash: string;
    readonly status: 'experimental';
    readonly authorship: 'human-approved';
  };
  readonly responseMode: ResponseMode;
  readonly instructions: readonly PreparedHumanApprovedConversationInstruction[];
  readonly memory: readonly PreparedPersonalMemory[];
  readonly messages: readonly PreparedMessage[];
  readonly references?: readonly PreparedReferenceBlock[];
  readonly diagnostics: {
    readonly historyTurnCount: number;
    readonly memoryCount: number;
    readonly knowledgeChunkCount: number;
    readonly responseModeDiagnosticOnly: true;
    readonly historySelection: PreparedSelectionDiagnostics;
    readonly memorySelection: PreparedSelectionDiagnostics;
    readonly knowledgeSelection: PreparedSelectionDiagnostics;
    readonly estimatedTokensByLayer: {
      readonly policy: number;
      readonly history: number;
      readonly currentMessage: number;
      readonly memory: number;
      readonly grimorioKnowledge: number;
      readonly total: number;
    };
  };
}
