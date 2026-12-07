import type { ConversationGuidance } from './conversation-guidance';
import type { PreparedMessage, PreparedReferenceBlock } from './prepared-model-request';
export interface PreparedSabioCoreInstruction {
  readonly kind: 'sabio_core' | 'conversation_policy' | 'conversation_guidance';
  readonly authority: 'application';
  readonly content: string;
}
export interface PreparedSabioCoreRequest {
  readonly contextPolicy: {
    readonly id: 'sabio-core-context-v1';
    readonly version: string;
    readonly contentHash: string;
  };
  readonly sabioCore: {
    readonly id: 'sabio-core-v1';
    readonly version: string;
    readonly contentHash: string;
    readonly sourceRelease: string;
    readonly sourceDocuments: readonly string[];
  };
  readonly guidance?: ConversationGuidance;
  readonly instructions: readonly PreparedSabioCoreInstruction[];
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
