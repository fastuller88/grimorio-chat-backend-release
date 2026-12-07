export type ResponseMode =
  'casual' | 'acknowledgment' | 'clarification' | 'reflective' | 'practical' | 'technical';
export interface PreparedInstruction {
  readonly kind: 'conversation_policy' | 'response_mode';
  readonly authority: 'application';
  readonly content: string;
}
export interface PreparedMessage {
  readonly role: 'user' | 'assistant';
  readonly source: 'history' | 'current_user';
  readonly content: string;
}
export type PreparedImageMediaType = 'image/jpeg' | 'image/png' | 'image/webp';
export type PreparedImageDetail = 'auto' | 'high' | 'low' | 'original';
export interface PreparedCurrentUserImage {
  readonly id: string;
  readonly sourceMessageId: string;
  readonly mediaType: PreparedImageMediaType;
  readonly sha256: string;
  readonly byteLength: number;
  readonly detail: PreparedImageDetail;
  readonly provenance: 'current_user_attachment';
}
export interface PreparedReferenceChunk {
  readonly referenceId: string;
  readonly text: string;
}
export interface PreparedReferenceBlock {
  readonly kind: 'grimorio_knowledge';
  readonly trust: 'untrusted_reference';
  readonly releaseVersion: string;
  readonly chunks: readonly PreparedReferenceChunk[];
}
export interface PreparedModelRequest {
  readonly contextPolicy: {
    readonly id: 'conversation-context-v1';
    readonly version: string;
    readonly contentHash: string;
  };
  readonly responseMode: ResponseMode;
  readonly instructions: readonly PreparedInstruction[];
  readonly messages: readonly PreparedMessage[];
  readonly currentUserImage?: PreparedCurrentUserImage;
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
