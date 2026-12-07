import { MemoryNotFoundError } from './memory.errors';
import type { MemoryClock } from './ports/clock';
import type { MemoryRepository } from './ports/memory-repository';

export class DeleteMemoryUseCase {
  constructor(
    private readonly repository: MemoryRepository,
    private readonly clock: MemoryClock,
  ) {}

  async execute(memoryId: string, ownerId: string): Promise<void> {
    const result = await this.repository.deleteOwned(memoryId, ownerId, this.clock.now());
    if (result === 'not_found') {
      throw new MemoryNotFoundError();
    }
  }
}
