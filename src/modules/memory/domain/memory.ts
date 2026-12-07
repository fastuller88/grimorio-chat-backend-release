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

export const MAX_MEMORY_CONTENT_LENGTH = 4_000;

export function assertValidMemoryContent(content: string): void {
  if (
    content.length === 0 ||
    content.length > MAX_MEMORY_CONTENT_LENGTH ||
    content.trim().length === 0
  ) {
    throw new Error('Invalid memory content');
  }
}

export function assertValidMemoryConfidence(confidence: number): void {
  if (!Number.isFinite(confidence) || confidence < 0 || confidence > 1) {
    throw new Error('Invalid memory confidence');
  }
}
