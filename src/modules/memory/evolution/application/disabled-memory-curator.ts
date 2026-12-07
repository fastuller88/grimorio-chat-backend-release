import type { MemoryCuratorPort } from './memory-curator.port';
import type { MemoryCuratorResult } from '../domain/memory-evolution';

export class DisabledMemoryCurator implements MemoryCuratorPort {
  analyze(): Promise<MemoryCuratorResult> {
    return Promise.resolve({
      outcome: 'invalid',
      abstentionReason: 'memory_curator_disabled',
      proposals: [],
    });
  }
}
