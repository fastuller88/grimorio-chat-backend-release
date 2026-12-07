import { getModelToken } from '@nestjs/mongoose';
import type { Model } from 'mongoose';

import { GrimorioService } from '../../src/modules/grimorio/application/grimorio.service';
import {
  GRIMORIO_REPOSITORY,
  type GrimorioRepository,
} from '../../src/modules/grimorio/application/ports/grimorio-repository';
import {
  GRIMORIO_RETRIEVAL_PORT,
  type GrimorioRetrievalPort,
} from '../../src/modules/grimorio/application/ports/grimorio-retrieval.port';
import {
  GrimorioReleaseRecord,
  GrimorioStateRecord,
  KnowledgeDocumentRecord,
  KnowledgeDocumentVersionRecord,
} from '../../src/modules/grimorio/infrastructure/persistence/grimorio.schemas';
import {
  closeTestApplication,
  createTestApplication,
  type TestApplication,
} from '../support/create-test-application';

describe('MongooseGrimorioRepository', () => {
  let testApplication: TestApplication;
  let service: GrimorioService;
  let repository: GrimorioRepository;
  let retrieval: GrimorioRetrievalPort;

  beforeAll(async () => {
    testApplication = await createTestApplication();
    service = testApplication.app.get(GrimorioService);
    repository = testApplication.app.get(GRIMORIO_REPOSITORY);
    retrieval = testApplication.app.get(GRIMORIO_RETRIEVAL_PORT);
    for (const record of [
      KnowledgeDocumentRecord,
      KnowledgeDocumentVersionRecord,
      GrimorioReleaseRecord,
      GrimorioStateRecord,
    ]) {
      await testApplication.app.get<Model<unknown>>(getModelToken(record.name)).init();
    }
  });

  afterAll(async () => {
    if (testApplication !== undefined) await closeTestApplication(testApplication);
  });

  it('keeps document versions and release manifests immutable and idempotent', async () => {
    const firstDocument = await service.createDocument({
      curatorId: 'curator-integration',
      clientDocumentId: 'integration-document',
      slug: 'integration-document',
    });
    const retriedDocument = await service.createDocument({
      curatorId: 'curator-integration',
      clientDocumentId: 'integration-document',
      slug: 'integration-document',
    });
    expect(firstDocument.created).toBe(true);
    expect(retriedDocument).toEqual({ created: false, document: firstDocument.document });

    const firstVersion = await service.createVersion({
      curatorId: 'curator-integration',
      documentId: firstDocument.document.id,
      clientVersionId: 'integration-version-1',
      title: 'Operations handbook',
      sections: [{ heading: 'Rollback', content: 'Restore the previous reviewed release safely.' }],
      tags: ['operations'],
      aliases: ['runbook'],
    });
    const retriedVersion = await service.createVersion({
      curatorId: 'curator-integration',
      documentId: firstDocument.document.id,
      clientVersionId: 'integration-version-1',
      title: 'Operations handbook',
      sections: [{ heading: 'Rollback', content: 'Restore the previous reviewed release safely.' }],
      tags: ['operations'],
      aliases: ['runbook'],
    });
    expect(retriedVersion).toEqual({ created: false, version: firstVersion.version });

    const release = await service.createRelease({
      curatorId: 'curator-integration',
      clientReleaseId: 'integration-release-1',
      versionIds: [firstVersion.version.id],
    });
    const retriedRelease = await service.createRelease({
      curatorId: 'curator-integration',
      clientReleaseId: 'integration-release-1',
      versionIds: [firstVersion.version.id],
    });
    expect(retriedRelease).toEqual({ created: false, release: release.release });
    expect((await repository.findVersions([firstVersion.version.id]))[0]).toEqual(
      firstVersion.version,
    );
    expect(await repository.findRelease(release.release.id)).toEqual(release.release);
  });

  it('retrieves only from the selected release and rolls the atomic pointer back', async () => {
    const document = await service.createDocument({
      curatorId: 'curator-release',
      clientDocumentId: 'release-document',
      slug: 'release-document',
    });
    const versionOne = await service.createVersion({
      curatorId: 'curator-release',
      documentId: document.document.id,
      clientVersionId: 'release-version-1',
      title: 'Release one',
      sections: [{ heading: 'Canary', content: 'The amber canary procedure is active.' }],
      tags: [],
      aliases: [],
    });
    const releaseOne = await service.createRelease({
      curatorId: 'curator-release',
      clientReleaseId: 'selected-release-1',
      versionIds: [versionOne.version.id],
    });
    const firstPointer = await service.publish(releaseOne.release.id);

    const versionTwo = await service.createVersion({
      curatorId: 'curator-release',
      documentId: document.document.id,
      clientVersionId: 'release-version-2',
      title: 'Release two',
      sections: [{ heading: 'Falcon', content: 'The blue falcon procedure supersedes canary.' }],
      tags: [],
      aliases: [],
    });
    const releaseTwo = await service.createRelease({
      curatorId: 'curator-release',
      clientReleaseId: 'selected-release-2',
      versionIds: [versionTwo.version.id],
    });
    const secondPointer = await service.publish(releaseTwo.release.id);
    expect(secondPointer.revision).toBe(firstPointer.revision + 1);

    const currentResult = await retrieval.retrieve({
      query: 'amber canary',
      limit: 5,
      tokenBudget: 500,
    });
    expect(currentResult.releaseId).toBe(releaseTwo.release.id);
    expect(currentResult.chunks).toHaveLength(1);
    expect(currentResult.chunks.at(0)?.documentVersionId).toBe(versionTwo.version.id);

    const exactOldRelease = await retrieval.retrieve({
      query: 'amber canary',
      releaseId: releaseOne.release.id,
      limit: 5,
      tokenBudget: 500,
    });
    expect(exactOldRelease.chunks.map((chunk) => chunk.documentVersionId)).toEqual([
      versionOne.version.id,
    ]);

    const rolledBack = await service.rollback(releaseOne.release.id);
    expect(rolledBack).toMatchObject({
      releaseId: releaseOne.release.id,
      revision: secondPointer.revision + 1,
    });
    expect(await repository.findRelease(releaseOne.release.id)).toMatchObject({
      status: 'published',
    });
    expect(await repository.findRelease(releaseTwo.release.id)).toMatchObject({
      status: 'superseded',
    });
  });

  it('allows only one compare-and-swap activation for a pointer revision', async () => {
    const current = await repository.getCurrentRelease();
    expect(current).not.toBeNull();
    const attempts = await Promise.all([
      repository.activateRelease(
        '10000000-0000-4000-8000-000000000001',
        current!.revision,
        new Date('2026-07-19T00:00:00.000Z'),
      ),
      repository.activateRelease(
        '10000000-0000-4000-8000-000000000002',
        current!.revision,
        new Date('2026-07-19T00:00:00.000Z'),
      ),
    ]);
    expect(attempts.filter((attempt) => attempt !== null)).toHaveLength(1);
  });
});
