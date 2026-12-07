import { assertValidMemoryContent, type Memory } from '../domain/memory';
import { MemoryNotFoundError, MemoryVersionConflictError } from './memory.errors';
import type { MemoryClock } from './ports/clock';
import type { MemoryRepository } from './ports/memory-repository';

export interface CorrectMemoryInput {
  memoryId: string;
  ownerId: string;
  expectedVersion: number;
  content: string;
}

export class CorrectMemoryUseCase {
  constructor(
    private readonly repository: MemoryRepository,
    private readonly clock: MemoryClock,
  ) {}

  async execute(input: CorrectMemoryInput): Promise<Memory> {
    assertValidMemoryContent(input.content);
    const result = await this.repository.correctOwned(
      input.memoryId,
      input.ownerId,
      input.expectedVersion,
      input.content,
      this.clock.now(),
    );
    if (result.outcome === 'not_found') {
      throw new MemoryNotFoundError();
    }
    if (result.outcome === 'conflict') {
      throw new MemoryVersionConflictError();
    }
    return result.memory;
  }
}
