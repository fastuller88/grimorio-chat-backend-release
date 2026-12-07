import type { Conversation } from '../domain/conversation';
import type { GrimorioScopeResolverPort } from './grimorio-scope-resolver.port';
import type { Clock } from './ports/clock';
import type { CanonicalConversationRepository } from './ports/conversation-repository';
import type { IdGenerator } from './ports/id-generator';

export class GetOrCreateCanonicalConversationUseCase {
  constructor(
    private readonly conversations: CanonicalConversationRepository,
    private readonly ids: IdGenerator,
    private readonly clock: Clock,
    private readonly scopes: GrimorioScopeResolverPort,
  ) {}

  async execute(ownerId: string): Promise<Conversation> {
    const createdAt = this.clock.now();
    const scope = await this.scopes.resolveDefaultOwnerScope(ownerId);
    return this.conversations.findOrCreateCanonical({
      id: this.ids.generate(),
      ownerId,
      grimorioId: scope.grimorioId,
      isCanonical: true,
      createdAt,
      updatedAt: createdAt,
    });
  }
}
