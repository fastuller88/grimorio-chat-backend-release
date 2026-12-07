import type {
  GrimorioScopeResolverPort,
  ResolvedGrimorioScope,
} from './grimorio-scope-resolver.port';
import type { Clock } from './ports/clock';
import type { ConversationRepository } from './ports/conversation-repository';
import type { GrimorioLineageRepository } from './ports/grimorio-lineage-repository';
import type { IdGenerator } from './ports/id-generator';

export class RepositoryGrimorioScopeResolver implements GrimorioScopeResolverPort {
  constructor(
    private readonly lineages: GrimorioLineageRepository,
    private readonly conversations: ConversationRepository,
    private readonly ids: IdGenerator,
    private readonly clock: Clock,
  ) {}

  async resolveDefaultOwnerScope(ownerId: string): Promise<ResolvedGrimorioScope> {
    const lineage = await this.lineages.getOrCreateDefault(
      ownerId,
      this.ids.generate(),
      this.clock.now(),
    );
    return { ownerId, grimorioId: lineage.id };
  }

  async resolveOwnedConversationScope(input: {
    readonly ownerId: string;
    readonly conversationId: string;
  }): Promise<ResolvedGrimorioScope | null> {
    const conversation = await this.conversations.findOwnedById(
      input.conversationId,
      input.ownerId,
    );
    if (conversation === null) return null;
    if (conversation.grimorioId !== undefined)
      return { ownerId: input.ownerId, grimorioId: conversation.grimorioId };
    const scope = await this.resolveDefaultOwnerScope(input.ownerId);
    const assigned = await this.conversations.assignOwnedGrimorioIfMissing?.(
      input.conversationId,
      input.ownerId,
      scope.grimorioId,
    );
    if (assigned === null || assigned === undefined || assigned.grimorioId === undefined)
      return null;
    return { ownerId: input.ownerId, grimorioId: assigned.grimorioId };
  }
}
