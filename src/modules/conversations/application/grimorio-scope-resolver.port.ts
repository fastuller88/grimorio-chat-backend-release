export interface ResolvedGrimorioScope {
  readonly ownerId: string;
  readonly grimorioId: string;
}

export const GRIMORIO_SCOPE_RESOLVER = Symbol('GRIMORIO_SCOPE_RESOLVER');

export interface GrimorioScopeResolverPort {
  resolveDefaultOwnerScope(ownerId: string): Promise<ResolvedGrimorioScope>;
  resolveOwnedConversationScope(input: {
    readonly ownerId: string;
    readonly conversationId: string;
  }): Promise<ResolvedGrimorioScope | null>;
}
