import type { GrimorioScopeResolverPort } from '../../conversations/application/grimorio-scope-resolver.port';
import type { OrganicLineageDisposition } from '../../inference/application/lineage/evolve-organic-lineage';
import { GetOrganicLineageLaboratoryUseCase } from './get-organic-lineage-laboratory.use-case';
import { OrganicLineageLaboratoryStore } from '../../inference/application/lineage/organic-lineage-laboratory.store';

describe('GetOrganicLineageLaboratoryUseCase', () => {
  it('returns only the owner and Grimorio scoped lineage', async () => {
    const store = new OrganicLineageLaboratoryStore();
    store.save(disposition('owner-1', 'grimorio-1', 'visible'));
    store.save(disposition('owner-2', 'grimorio-1', 'foreign-owner'));
    store.save(disposition('owner-1', 'grimorio-2', 'foreign-grimorio'));
    const useCase = new GetOrganicLineageLaboratoryUseCase(scopes('grimorio-1'), store);

    await expect(
      useCase.execute({ ownerId: 'owner-1', conversationId: 'conversation-1' }),
    ).resolves.toMatchObject({ dispositions: [{ key: 'visible' }] });
  });

  it('returns non-enumerating null for an absent or foreign conversation', async () => {
    const useCase = new GetOrganicLineageLaboratoryUseCase(
      scopes(null),
      new OrganicLineageLaboratoryStore(),
    );
    await expect(
      useCase.execute({ ownerId: 'owner-1', conversationId: 'foreign' }),
    ).resolves.toBeNull();
  });
});

function scopes(grimorioId: string | null): GrimorioScopeResolverPort {
  return {
    resolveDefaultOwnerScope: jest.fn(),
    resolveOwnedConversationScope: jest
      .fn()
      .mockResolvedValue(grimorioId === null ? null : { ownerId: 'owner-1', grimorioId }),
  };
}

function disposition(
  ownerId: string,
  relationshipId: string,
  key: string,
): OrganicLineageDisposition {
  return {
    key,
    ownerId,
    relationshipId,
    version: 2,
    state: 'mature' as const,
    orientation: 'Synthetic orientation',
    contexts: ['reflection'],
    reinforcementSignalIds: ['one', 'two'],
    reinforcementEpisodeIds: ['conversation-1', 'conversation-2'],
    weakeningSignalIds: [],
    contradictionSignalIds: [],
    lastEvolvedAt: '2026-08-04T20:00:00.000Z',
  };
}
