import type { MemoryPage, MemoryPosition, MemoryRepository } from './ports/memory-repository';

export interface ListMemoriesInput {
  ownerId: string;
  after: MemoryPosition | null;
  limit: number;
}

export class ListMemoriesUseCase {
  constructor(private readonly repository: MemoryRepository) {}

  execute(input: ListMemoriesInput): Promise<MemoryPage> {
    return this.repository.listOwnedActive(input.ownerId, input.after, input.limit);
  }
}
