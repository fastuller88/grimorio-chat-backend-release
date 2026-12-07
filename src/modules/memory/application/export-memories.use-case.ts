import type { Memory } from '../domain/memory';
import { MemoryExportTooLargeError } from './memory.errors';
import type { MemoryClock } from './ports/clock';
import type { MemoryRepository } from './ports/memory-repository';

export interface MemoryExport {
  exportedAt: Date;
  memories: Memory[];
}

const MAX_SYNCHRONOUS_EXPORT_MEMORIES = 10_000;

export class ExportMemoriesUseCase {
  constructor(
    private readonly repository: MemoryRepository,
    private readonly clock: MemoryClock,
  ) {}

  async execute(ownerId: string): Promise<MemoryExport> {
    const memories = await this.repository.exportOwnedActive(
      ownerId,
      MAX_SYNCHRONOUS_EXPORT_MEMORIES + 1,
    );
    if (memories.length > MAX_SYNCHRONOUS_EXPORT_MEMORIES) {
      throw new MemoryExportTooLargeError();
    }
    return {
      exportedAt: this.clock.now(),
      memories,
    };
  }
}
