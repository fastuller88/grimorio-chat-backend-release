import type { GrimorioScopeResolverPort } from '../../../conversations/application/grimorio-scope-resolver.port';
import type { EvolutionMemoryCandidate } from '../domain/memory-evolution';
import type { MemoryEvolutionRepository } from './memory-evolution-repository.port';

export class GetOwnedActiveMemoryCandidate {
  constructor(
    private readonly scopes: GrimorioScopeResolverPort,
    private readonly repository: MemoryEvolutionRepository,
  ) {}

  async execute(input: {
    readonly ownerId: string;
    readonly conversationId: string;
    readonly memoryId: string;
  }): Promise<EvolutionMemoryCandidate | null> {
    const scope = await this.scopes.resolveOwnedConversationScope({
      ownerId: input.ownerId,
      conversationId: input.conversationId,
    });
    if (scope === null) return null;
    try {
      const candidate = await this.repository.findOwnedCandidate(input.memoryId, scope);
      return candidate?.status === 'active' ? candidate : null;
    } catch {
      return null;
    }
  }
}
