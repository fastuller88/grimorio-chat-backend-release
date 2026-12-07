import type { GrimorioScopeResolverPort } from '../../conversations/application/grimorio-scope-resolver.port';
import type { EvolutionMemoryCandidate } from '../evolution/domain/memory-evolution';
import type { MemoryEvolutionRepository } from '../evolution/application/memory-evolution-repository.port';
import type {
  MemoryContextQueryInput,
  MemoryContextQueryPort,
  MemoryContextRecord,
} from './memory-context-query.port';

export class CompositeMemoryContextQuery implements MemoryContextQueryPort {
  constructor(
    private readonly canonical: MemoryContextQueryPort,
    private readonly scopes: GrimorioScopeResolverPort,
    private readonly evolution: MemoryEvolutionRepository,
  ) {}

  async readOwned(input: MemoryContextQueryInput): Promise<readonly MemoryContextRecord[]> {
    const canonical = await this.canonical.readOwned(input);
    if (this.evolution.listOwnedActiveForContext === undefined) return canonical;
    try {
      const scope = await this.scopes.resolveOwnedConversationScope({
        ownerId: input.ownerId,
        conversationId: input.conversationId,
      });
      if (scope === null) return canonical;
      const living = await this.evolution.listOwnedActiveForContext({
        scope,
        asOf: input.asOf,
        currentSourceMessageId: input.currentSourceMessageId,
        limit: input.limit,
      });
      return Object.freeze(
        [...canonical, ...living.map(toContextRecord)]
          .filter(
            (memory, index, memories) => memories.findIndex(({ id }) => id === memory.id) === index,
          )
          .sort(
            (left, right) =>
              right.updatedAt.getTime() - left.updatedAt.getTime() ||
              left.id.localeCompare(right.id),
          )
          .slice(0, input.limit),
      );
    } catch {
      return canonical;
    }
  }
}

function toContextRecord(candidate: EvolutionMemoryCandidate): MemoryContextRecord {
  return Object.freeze({
    id: candidate.id,
    status: 'confirmed' as const,
    kind: mapKind(candidate.kind),
    content: candidate.claim,
    confidence: candidate.explicitness === 'explicit_request' ? 1 : 0.8,
    sources: Object.freeze(
      candidate.evidence.map((evidence) =>
        Object.freeze({
          conversationId: evidence.conversationId,
          messageId: evidence.messageId,
          role: evidence.role === 'user' ? ('origin' as const) : ('shared_elaboration' as const),
        }),
      ),
    ),
    version: candidate.version,
    createdAt: candidate.createdAt,
    updatedAt: candidate.updatedAt,
  });
}

function mapKind(kind: EvolutionMemoryCandidate['kind']): MemoryContextRecord['kind'] {
  if (kind === 'preference' || kind === 'conversation_convention') return 'preference';
  if (kind === 'episode') return 'episode';
  if (kind === 'symbol') return 'symbol';
  return 'fact';
}
