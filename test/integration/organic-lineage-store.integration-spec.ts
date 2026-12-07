import { getModelToken } from '@nestjs/mongoose';
import type { Model } from 'mongoose';

import { ORGANIC_LINEAGE_STORE } from '../../src/modules/inference/application/lineage/organic-lineage-laboratory.store';
import type { OrganicLineageStorePort } from '../../src/modules/inference/application/lineage/organic-lineage-laboratory.store';
import type { OrganicLineageDisposition } from '../../src/modules/inference/application/lineage/evolve-organic-lineage';
import { MongooseOrganicLineageStore } from '../../src/modules/inference/infrastructure/persistence/mongoose-organic-lineage.store';
import {
  OrganicLineageDispositionDocument,
  OrganicLineageObservationDocument,
} from '../../src/modules/inference/infrastructure/persistence/organic-lineage.schema';
import {
  closeTestApplication,
  createTestApplication,
  type TestApplication,
} from '../support/create-test-application';

describe('MongooseOrganicLineageStore', () => {
  let testApplication: TestApplication;
  let store: OrganicLineageStorePort;
  let dispositions: Model<OrganicLineageDispositionDocument>;
  let observations: Model<OrganicLineageObservationDocument>;

  beforeAll(async () => {
    testApplication = await createTestApplication();
    store = testApplication.app.get<OrganicLineageStorePort>(ORGANIC_LINEAGE_STORE);
    dispositions = testApplication.app.get(getModelToken(OrganicLineageDispositionDocument.name));
    observations = testApplication.app.get(getModelToken(OrganicLineageObservationDocument.name));
    await Promise.all([dispositions.init(), observations.init()]);
  });

  afterAll(async () => {
    if (testApplication !== undefined) await closeTestApplication(testApplication);
  });

  it('recovers the exact owner-and-Grimorio snapshot through a fresh store instance', async () => {
    await store.save(disposition('owner-restart', 'grimorio-restart'));
    await store.recordObservation({
      ownerId: 'owner-restart',
      relationshipId: 'grimorio-restart',
      responseId: 'response-restart',
      outcome: 'reinforcement',
      observedAt: '2026-08-04T20:00:00.000Z',
    });

    const restartedStore = new MongooseOrganicLineageStore(dispositions, observations);

    await expect(restartedStore.list('owner-restart', 'grimorio-restart')).resolves.toEqual({
      dispositions: [disposition('owner-restart', 'grimorio-restart')],
      lastObservation: {
        responseId: 'response-restart',
        outcome: 'reinforcement',
        observedAt: '2026-08-04T20:00:00.000Z',
      },
    });
  });

  it('filters every read by both owner and Grimorio', async () => {
    await store.save(disposition('owner-isolated', 'grimorio-a'));
    await expect(store.list('foreign-owner', 'grimorio-a')).resolves.toEqual({
      dispositions: [],
      lastObservation: null,
    });
    await expect(store.list('owner-isolated', 'grimorio-b')).resolves.toEqual({
      dispositions: [],
      lastObservation: null,
    });
  });

  it('converges duplicate disposition and observation writes', async () => {
    const item = disposition('owner-idempotent', 'grimorio-idempotent');
    await Promise.all([store.save(item), store.save(item)]);
    const observation = {
      ownerId: item.ownerId,
      relationshipId: item.relationshipId,
      responseId: 'response-idempotent',
      outcome: 'reinforcement' as const,
      observedAt: '2026-08-04T20:00:00.000Z',
    };
    await Promise.all([store.recordObservation(observation), store.recordObservation(observation)]);

    await expect(store.list(item.ownerId, item.relationshipId)).resolves.toMatchObject({
      dispositions: [{ key: item.key, version: 1 }],
      lastObservation: { responseId: observation.responseId },
    });
    await expect(
      store.hasObservedResponse(item.ownerId, item.relationshipId, observation.responseId),
    ).resolves.toBe(true);
  });

  it('allows only one concurrent observer claim for a response', async () => {
    const claim = {
      ownerId: 'owner-claim',
      relationshipId: 'grimorio-claim',
      responseId: 'response-claim',
      observedAt: '2026-08-04T20:00:00.000Z',
    };

    const results = await Promise.all([
      store.claimObservation(claim),
      store.claimObservation(claim),
    ]);

    expect(results.sort()).toEqual([false, true]);
    await store.recordObservation({ ...claim, outcome: 'reinforcement' });
    await expect(store.list(claim.ownerId, claim.relationshipId)).resolves.toMatchObject({
      lastObservation: { responseId: claim.responseId, outcome: 'reinforcement' },
    });
  });

  it('preserves independent concurrent reinforcements instead of losing one update', async () => {
    const base = {
      ownerId: 'owner-concurrent',
      relationshipId: 'grimorio-concurrent',
      dispositionKey: 'paced-meaning-making',
      kind: 'reinforcement' as const,
      authority: 'behavioral' as const,
      context: 'received paced reflection',
      orientation: 'Develop meaning with breathing room when it helps.',
      occurredAt: '2026-08-04T20:00:00.000Z',
    };

    await Promise.all([
      store.evolve({
        ...base,
        id: 'response-concurrent-1',
        episodeId: 'conversation-concurrent-1',
        evidenceHash: 'hash-concurrent-1',
      }),
      store.evolve({
        ...base,
        id: 'response-concurrent-2',
        episodeId: 'conversation-concurrent-2',
        evidenceHash: 'hash-concurrent-2',
      }),
    ]);

    const snapshot = await store.list(base.ownerId, base.relationshipId);
    expect(snapshot.dispositions).toHaveLength(1);
    expect(snapshot.dispositions[0]).toMatchObject({ state: 'mature', version: 2 });
    expect(snapshot.dispositions[0]?.reinforcementEpisodeIds).toEqual(
      expect.arrayContaining(['conversation-concurrent-1', 'conversation-concurrent-2']),
    );
  });
});

function disposition(ownerId: string, relationshipId: string): OrganicLineageDisposition {
  return Object.freeze({
    key: 'paced-meaning-making',
    ownerId,
    relationshipId,
    version: 1,
    state: 'emerging' as const,
    orientation: 'Develop meaning with breathing room and a restrained ending when it helps.',
    contexts: Object.freeze(['received reflective exchange']),
    reinforcementSignalIds: Object.freeze(['response-1']),
    reinforcementEpisodeIds: Object.freeze(['conversation-1']),
    weakeningSignalIds: Object.freeze([]),
    contradictionSignalIds: Object.freeze([]),
    lastEvolvedAt: '2026-08-04T20:00:00.000Z',
  });
}
