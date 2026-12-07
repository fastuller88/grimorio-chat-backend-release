import type { GrimorioScopeResolverPort } from '../../../conversations/application/grimorio-scope-resolver.port';
import type {
  ActiveConversationMemory,
  ActiveConversationMemoryReader,
} from '../../../conversations/application/active-conversation-memory-reader.port';
import type { RelatedMemorySelectorPort } from './related-memory-selector.port';
import type { MemoryEvolutionRepository } from './memory-evolution-repository.port';

const MAXIMUM_CANDIDATES = 20;
const MAXIMUM_MEMORIES = 3;
const MAXIMUM_CONVERSATION_CONVENTIONS = 2;

export class RepositoryActiveConversationMemoryReader implements ActiveConversationMemoryReader {
  constructor(
    private readonly scopes: GrimorioScopeResolverPort,
    private readonly repository: MemoryEvolutionRepository,
    private readonly relatedSelector: RelatedMemorySelectorPort,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async readRelevant(input: {
    readonly ownerId: string;
    readonly conversationId: string;
    readonly currentMessageId: string;
    readonly currentMessage: string;
  }): Promise<readonly ActiveConversationMemory[]> {
    try {
      const scope = await this.scopes.resolveOwnedConversationScope({
        ownerId: input.ownerId,
        conversationId: input.conversationId,
      });
      if (scope === null) return [];

      const pool = await this.repository.listEligibleRelatedCandidates(
        scope,
        this.now(),
        MAXIMUM_CANDIDATES,
      );
      const conventions = pool.items
        .filter(
          (candidate) =>
            candidate.status === 'active' && candidate.kind === 'conversation_convention',
        )
        .slice(0, MAXIMUM_CONVERSATION_CONVENTIONS);
      const related = await this.relatedSelector.select({
        scope,
        currentMessageId: input.currentMessageId,
        currentText: input.currentMessage,
        actionHint: 'unknown',
        kindHints: [],
        now: this.now().toISOString(),
      });
      const selected = [...conventions, ...related.items.filter((item) => item.status === 'active')]
        .filter(
          (candidate, index, items) =>
            items.findIndex((item) => item.id === candidate.id) === index,
        )
        .slice(0, MAXIMUM_MEMORIES);
      return selected.map((candidate) => ({
        id: candidate.id,
        ownerId: candidate.ownerId,
        kind: mapKind(candidate.kind),
        content: candidate.claim,
        sourceMessageIds: candidate.evidenceMessageIds,
        version: 1,
      }));
    } catch {
      return [];
    }
  }
}

function mapKind(kind: string): ActiveConversationMemory['kind'] {
  if (kind === 'preference' || kind === 'conversation_convention') return 'confirmed_preference';
  if (kind === 'symbol') return 'symbolic';
  if (kind === 'episode') return 'episodic';
  return 'confirmed_fact';
}
