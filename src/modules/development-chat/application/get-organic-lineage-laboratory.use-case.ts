import type { GrimorioScopeResolverPort } from '../../conversations/application/grimorio-scope-resolver.port';
import type {
  OrganicLineageLaboratorySnapshot,
  OrganicLineageStorePort,
} from '../../inference/application/lineage/organic-lineage-laboratory.store';

export class GetOrganicLineageLaboratoryUseCase {
  constructor(
    private readonly scopes: GrimorioScopeResolverPort,
    private readonly store: OrganicLineageStorePort,
  ) {}

  async execute(input: {
    readonly ownerId: string;
    readonly conversationId: string;
  }): Promise<OrganicLineageLaboratorySnapshot | null> {
    const scope = await this.scopes.resolveOwnedConversationScope(input);
    if (scope === null) return null;
    return this.store.list(input.ownerId, scope.grimorioId);
  }
}
