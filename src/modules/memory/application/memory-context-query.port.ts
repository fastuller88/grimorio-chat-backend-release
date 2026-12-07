import type { MemoryKind, MemorySource, MemoryStatus } from '../domain/memory';

export const MEMORY_CONTEXT_QUERY_PORT = Symbol('MEMORY_CONTEXT_QUERY_PORT');

export interface MemoryContextRecord {
  readonly id: string;
  readonly status: MemoryStatus;
  readonly kind: MemoryKind;
  readonly content: string;
  readonly confidence: number;
  readonly sources: readonly MemorySource[];
  readonly version: number;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export interface MemoryContextQueryInput {
  readonly ownerId: string;
  readonly conversationId: string;
  readonly asOf: Date;
  readonly currentSourceMessageId: string;
  readonly limit: number;
}

export interface MemoryContextQueryPort {
  readOwned(input: MemoryContextQueryInput): Promise<readonly MemoryContextRecord[]>;
}
