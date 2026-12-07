export type MemoryOrigin = 'user_statement' | 'model_inference';
export type MemoryStatus = 'proposed' | 'confirmed';
export type MemoryKind =
  'general' | 'fact' | 'preference' | 'episode' | 'symbol' | 'relational_pact' | 'shared_world';
export type MemorySourceRole =
  'origin' | 'shared_elaboration' | 'meaning_assignment' | 'explicit_confirmation' | 'correction';
export interface MemoryProvenance {
  conversationId: string;
  messageId: string;
}
export interface MemorySource extends MemoryProvenance {
  role: MemorySourceRole;
}
export interface Memory {
  id: string;
  ownerId: string;
  clientMemoryId: string;
  content: string;
  origin: MemoryOrigin;
  status: MemoryStatus;
  provenance: MemoryProvenance;
  kind: MemoryKind;
  confidence: number;
  sources: MemorySource[];
  version: number;
  createdAt: Date;
  updatedAt: Date;
}
export declare const MAX_MEMORY_CONTENT_LENGTH: number;
export declare function assertValidMemoryContent(content: string): void;
export declare function assertValidMemoryConfidence(confidence: number): void;
