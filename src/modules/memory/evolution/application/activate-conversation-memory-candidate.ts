import type { GrimorioScopeResolverPort } from '../../../conversations/application/grimorio-scope-resolver.port';
import type { EvolutionMemoryCandidate } from '../domain/memory-evolution';
import type { MemoryEvolutionRepository } from './memory-evolution-repository.port';
import { isLivingMemoryActivationEligible } from './living-memory-candidate-writer';

export class ActivateConversationMemoryCandidate {
  constructor(
    private readonly scopes: GrimorioScopeResolverPort,
    private readonly repository: MemoryEvolutionRepository,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async execute(input: {
    readonly ownerId: string;
    readonly conversationId: string;
    readonly candidateId: string;
  }): Promise<EvolutionMemoryCandidate | null> {
    const scope = await this.scopes.resolveOwnedConversationScope(input);
    if (scope === null) return null;
    const current = await this.repository.findOwnedCandidate(input.candidateId, scope);
    if (
      current === null ||
      (current.status !== 'candidate' && current.status !== 'active') ||
      (current.status === 'candidate' && !isLivingMemoryActivationEligible(current))
    )
      return null;
    if (this.repository.activateOwnedCandidate === undefined) return null;
    return this.repository.activateOwnedCandidate(input.candidateId, scope, this.now());
  }
}
