import type {
  PreparedMessage,
  PreparedReferenceBlock,
  ResponseMode,
} from './prepared-model-request';
export interface PreparedConversationMinimalPolicyInstruction {
  readonly kind: 'conversation_policy';
  readonly authority: 'application';
  readonly content: string;
}
export interface PreparedConversationMinimalPolicyRequest {
  readonly contextPolicy: {
    readonly id: 'conversation-minimal-policy-v1';
    readonly version: string;
    readonly contentHash: string;
  };
  readonly responseMode: ResponseMode;
  readonly instructions: readonly PreparedConversationMinimalPolicyInstruction[];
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
