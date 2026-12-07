import type {
  PreparedMessage,
  PreparedReferenceBlock,
  ResponseMode,
} from './prepared-model-request';
export interface PreparedSabioSufficiencyInstruction {
  readonly kind: 'response_sufficiency' | 'conversation_policy' | 'response_mode';
  readonly authority: 'application';
  readonly content: string;
}
export interface PreparedSabioSufficiencyRequest {
  readonly contextPolicy: {
    readonly id: 'conversation-context-v1';
    readonly version: string;
    readonly contentHash: string;
  };
  readonly responseSufficiency: {
    readonly id: 'response-sufficiency-v1';
    readonly version: string;
    readonly contentHash: string;
    readonly sourceDocument: string;
  };
  readonly responseMode: ResponseMode;
  readonly instructions: readonly PreparedSabioSufficiencyInstruction[];
  readonly messages: readonly PreparedMessage[];
  readonly references?: readonly PreparedReferenceBlock[];
  readonly diagnostics: {
    readonly historyTurnCount: number;
    readonly knowledgeChunkCount: number;
    readonly estimatedTokensByLayer: {
      readonly policy: number;
      readonly history: number;
      readonly currentMessage: number;
      readonly grimorioKnowledge: number;
      readonly total: number;
    };
  };
}
