import type { Memory } from '../../domain/memory';

export const MEMORY_REPOSITORY = Symbol('MEMORY_REPOSITORY');

export interface MemoryPosition {
  createdAt: Date;
  id: string;
}

export interface MemoryPage {
  items: Memory[];
  nextPosition: MemoryPosition | null;
}

export type CreateMemoryResult =
  | { outcome: 'created'; memory: Memory }
  | { outcome: 'existing'; memory: Memory }
  | { outcome: 'conflict' };

export type CorrectMemoryResult =
  | { outcome: 'updated'; memory: Memory }
  | { outcome: 'existing'; memory: Memory }
  | { outcome: 'conflict' }
  | { outcome: 'not_found' };

export type DeleteMemoryResult = 'deleted' | 'existing' | 'not_found';

export interface MemoryRepository {
  create(memory: Memory): Promise<CreateMemoryResult>;
  findOwnedActiveById(memoryId: string, ownerId: string): Promise<Memory | null>;
  listOwnedActive(
    ownerId: string,
    after: MemoryPosition | null,
    limit: number,
  ): Promise<MemoryPage>;
  exportOwnedActive(ownerId: string, limit: number): Promise<Memory[]>;
  listOwnedContext(input: {
    ownerId: string;
    asOf: Date;
    currentSourceMessageId: string;
    limit: number;
  }): Promise<Memory[]>;
  confirmOwned(memoryId: string, ownerId: string, updatedAt: Date): Promise<Memory | null>;
  correctOwned(
    memoryId: string,
    ownerId: string,
    expectedVersion: number,
    content: string,
    updatedAt: Date,
  ): Promise<CorrectMemoryResult>;
  deleteOwned(memoryId: string, ownerId: string, deletedAt: Date): Promise<DeleteMemoryResult>;
}
