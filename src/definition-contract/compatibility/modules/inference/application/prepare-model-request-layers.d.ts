import type { PreparedMessage, PreparedReferenceBlock } from './prepared-model-request';
export interface PrepareHistoryMessageInput {
  readonly role: 'user' | 'assistant';
  readonly content: string;
  readonly sourceMessageId?: string;
  readonly createdAt?: Date | string;
}
export interface PrepareModelRequestLayersInput {
  readonly currentUserMessage: string;
  readonly currentUserHasImage?: boolean;
  readonly currentSourceMessageId?: string;
  readonly history?: readonly PrepareHistoryMessageInput[];
  readonly historyLimit?: {
    readonly maxMessages: number;
    readonly maxEstimatedTokens: number;
  };
  readonly grimorio?: {
    readonly releaseVersion: string;
    readonly chunks: readonly {
      readonly headingPath: readonly string[];
      readonly content: string;
    }[];
  };
}
export interface PreparedModelRequestLayers {
  readonly messages: readonly PreparedMessage[];
  readonly references?: readonly PreparedReferenceBlock[];
  readonly diagnostics: {
    readonly historyTurnCount: number;
    readonly knowledgeChunkCount: number;
    readonly historySelection: {
      readonly candidateCount: number;
      readonly selectedIds: readonly string[];
      readonly excluded: readonly {
        readonly id: string;
        readonly reason: string;
      }[];
    };
    readonly estimatedTokensByLayer: {
      readonly history: number;
      readonly currentMessage: number;
      readonly grimorioKnowledge: number;
    };
  };
}
export declare function prepareModelRequestLayers(
  input: PrepareModelRequestLayersInput,
): PreparedModelRequestLayers;
