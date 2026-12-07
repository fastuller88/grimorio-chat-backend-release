import type { Memory } from '../domain/memory';
import { MemoryNotFoundError } from './memory.errors';
import type { MemoryClock } from './ports/clock';
import type { MemoryRepository } from './ports/memory-repository';

export class ConfirmMemoryUseCase {
  constructor(
    private readonly repository: MemoryRepository,
    private readonly clock: MemoryClock,
  ) {}

  async execute(memoryId: string, ownerId: string): Promise<Memory> {
    const memory = await this.repository.confirmOwned(memoryId, ownerId, this.clock.now());
    if (memory === null) {
      throw new MemoryNotFoundError();
    }
    return memory;
  }
}
