import type { MemoryCuratorResult, MemoryEpisodeInput } from '../domain/memory-evolution';

export const MEMORY_CURATOR = Symbol('MEMORY_CURATOR');
export interface MemoryCuratorPort {
  analyze(input: MemoryEpisodeInput): Promise<MemoryCuratorResult>;
}
