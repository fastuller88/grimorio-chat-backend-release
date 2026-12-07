import type { Conversation } from '../domain/conversation';
import type { Clock } from './ports/clock';
import type { ConversationRepository } from './ports/conversation-repository';
import type { IdGenerator } from './ports/id-generator';
import type { GrimorioScopeResolverPort } from './grimorio-scope-resolver.port';

export class CreateConversationUseCase {
  constructor(
    private readonly repository: ConversationRepository,
    private readonly idGenerator: IdGenerator,
    private readonly clock: Clock,
    private readonly scopes: GrimorioScopeResolverPort,
  ) {}

  async execute(ownerId: string): Promise<Conversation> {
    const createdAt = this.clock.now();
    const scope = await this.scopes.resolveDefaultOwnerScope(ownerId);
    const conversation: Conversation = {
      id: this.idGenerator.generate(),
      ownerId,
      grimorioId: scope.grimorioId,
      createdAt,
      updatedAt: createdAt,
    };
    await this.repository.create(conversation);
    return conversation;
  }
}
