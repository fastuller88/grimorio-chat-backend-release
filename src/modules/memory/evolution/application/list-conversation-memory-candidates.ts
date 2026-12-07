import type { GrimorioScopeResolverPort } from '../../../conversations/application/grimorio-scope-resolver.port';
import type { EvolutionMemoryCandidate } from '../domain/memory-evolution';
import type { MemoryEvolutionRepository } from './memory-evolution-repository.port';

export class ListConversationMemoryCandidates {
  constructor(
    private readonly scopes: GrimorioScopeResolverPort,
    private readonly repository: MemoryEvolutionRepository,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async execute(input: {
    readonly ownerId: string;
    readonly conversationId: string;
  }): Promise<readonly EvolutionMemoryCandidate[] | null> {
    const scope = await this.scopes.resolveOwnedConversationScope(input);
    if (scope === null) return null;
    try {
      const result = await this.repository.listEligibleRelatedCandidates(
        scope,
        this.now(),
        20,
        input.conversationId,
      );
      const candidates = await Promise.all(
        result.items
          .filter((item) => item.status === 'candidate' || item.status === 'active')
          .map((item) => this.repository.findOwnedCandidate(item.id, scope)),
      );
      return candidates.filter((item): item is EvolutionMemoryCandidate => item !== null);
    } catch {
      return [];
    }
  }
}
