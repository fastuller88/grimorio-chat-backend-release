import type { MemoryCuratorPort } from './memory-curator.port';
import type { MemoryCuratorResult, MemoryEpisodeInput } from '../domain/memory-evolution';

export class FakeMemoryCurator implements MemoryCuratorPort {
  constructor(
    private readonly scriptedResults: Readonly<Record<string, MemoryCuratorResult>> = {},
  ) {}

  analyze(input: MemoryEpisodeInput): Promise<MemoryCuratorResult> {
    const current = input.messages.at(-1);
    const scripted = current === undefined ? undefined : this.scriptedResults[current.id];
    return Promise.resolve(
      scripted ?? {
        outcome: 'completed',
        abstentionReason: 'fake_result_not_scripted',
        proposals: [],
      },
    );
  }
}
