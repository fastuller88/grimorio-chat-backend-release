import type {
  MemoryContextQueryInput,
  MemoryContextQueryPort,
  MemoryContextRecord,
} from './memory-context-query.port';
import type { MemoryRepository } from './ports/memory-repository';

export class RepositoryMemoryContextQuery implements MemoryContextQueryPort {
  constructor(private readonly memories: MemoryRepository) {}

  async readOwned(input: MemoryContextQueryInput): Promise<readonly MemoryContextRecord[]> {
    const memories = await this.memories.listOwnedContext(input);
    return memories.map((memory) =>
      Object.freeze({
        id: memory.id,
        status: memory.status,
        kind: memory.kind,
        content: memory.content,
        confidence: memory.confidence,
        sources: Object.freeze(memory.sources.map((source) => Object.freeze({ ...source }))),
        version: memory.version,
        createdAt: memory.createdAt,
        updatedAt: memory.updatedAt,
      }),
    );
  }
}
