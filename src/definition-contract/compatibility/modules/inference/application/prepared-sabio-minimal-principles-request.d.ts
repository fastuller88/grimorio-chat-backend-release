import type { ResponseMode } from './prepared-model-request';
import type { PreparedMessage, PreparedReferenceBlock } from './prepared-model-request';
export interface PreparedSabioMinimalPrinciplesInstruction {
  readonly kind: 'sabio_principles' | 'conversation_policy' | 'response_mode';
  readonly authority: 'application';
  readonly content: string;
}
export interface PreparedSabioMinimalPrinciplesRequest {
  readonly contextPolicy: {
    readonly id: 'conversation-context-v1';
    readonly version: string;
    readonly contentHash: string;
  };
  readonly sabioPrinciples: {
    readonly id: 'sabio-principles-minimal-v1';
    readonly version: string;
    readonly contentHash: string;
    readonly sourceDocument: string;
  };
  readonly responseMode: ResponseMode;
  readonly instructions: readonly PreparedSabioMinimalPrinciplesInstruction[];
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
