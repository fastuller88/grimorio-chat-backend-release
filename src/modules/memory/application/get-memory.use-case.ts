import type { Memory } from '../domain/memory';
import { MemoryNotFoundError } from './memory.errors';
import type { MemoryRepository } from './ports/memory-repository';

export class GetMemoryUseCase {
  constructor(private readonly repository: MemoryRepository) {}

  async execute(memoryId: string, ownerId: string): Promise<Memory> {
    const memory = await this.repository.findOwnedActiveById(memoryId, ownerId);
    if (memory === null) {
      throw new MemoryNotFoundError();
    }
    return memory;
  }
}
