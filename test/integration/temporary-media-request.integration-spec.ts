import { getModelToken } from '@nestjs/mongoose';
import type { Model } from 'mongoose';

import {
  TEMPORARY_MEDIA_REQUEST_REPOSITORY,
  type TemporaryMediaRequestRepository,
} from '../../src/modules/temporary-media/application/temporary-media.ports';
import { TemporaryMediaRequestDocument } from '../../src/modules/temporary-media/infrastructure/persistence/temporary-media-request.schema';
import {
  closeTestApplication,
  createTestApplication,
  type TestApplication,
} from '../support/create-test-application';

describe('temporary media request repository', () => {
  let testApplication: TestApplication;
  let repository: TemporaryMediaRequestRepository;
  let requests: Model<TemporaryMediaRequestDocument>;

  beforeAll(async () => {
    testApplication = await createTestApplication();
    repository = testApplication.app.get(TEMPORARY_MEDIA_REQUEST_REPOSITORY);
    requests = testApplication.app.get(getModelToken(TemporaryMediaRequestDocument.name));
    await requests.init();
  });

  afterEach(async () => {
    await requests.deleteMany({});
  });

  afterAll(async () => {
    await closeTestApplication(testApplication);
  });

  it('lets exactly one concurrent equivalent request acquire provider work', async () => {
    const input = {
      ownerId: 'owner-concurrent',
      kind: 'audio_transcription' as const,
      clientRequestId: 'client-audio-1',
      inputHash: 'a'.repeat(64),
      now: new Date(),
      expiresAt: new Date(Date.now() + 60_000),
    };

    const results = await Promise.all(Array.from({ length: 8 }, () => repository.begin(input)));
    expect(results.filter(({ state }) => state === 'acquired')).toHaveLength(1);
    expect(results.filter(({ state }) => state === 'pending')).toHaveLength(7);
    await expect(requests.countDocuments({ ownerId: input.ownerId })).resolves.toBe(1);
  });

  it('isolates client identifiers by owner and rejects different input for one owner', async () => {
    const base = {
      kind: 'image_interpretation' as const,
      clientRequestId: 'client-image-1',
      inputHash: 'b'.repeat(64),
      now: new Date(),
      expiresAt: new Date(Date.now() + 60_000),
    };
    await expect(repository.begin({ ...base, ownerId: 'owner-a' })).resolves.toEqual({
      state: 'acquired',
    });
    await expect(
      repository.begin({ ...base, ownerId: 'owner-a', inputHash: 'c'.repeat(64) }),
    ).resolves.toEqual({ state: 'conflict' });
    await expect(repository.begin({ ...base, ownerId: 'owner-b' })).resolves.toEqual({
      state: 'acquired',
    });
  });

  it('stores only the derived text and input fingerprint, never media bytes', async () => {
    const input = {
      ownerId: 'owner-result',
      kind: 'audio_transcription' as const,
      clientRequestId: 'client-result-1',
      inputHash: 'd'.repeat(64),
      now: new Date(),
      expiresAt: new Date(Date.now() + 60_000),
    };
    await repository.begin(input);
    await repository.complete({ ...input, text: 'texto temporal' });

    const stored = await requests.findOne({ ownerId: input.ownerId }).lean().exec();
    expect(stored).toMatchObject({
      status: 'completed',
      text: 'texto temporal',
      inputHash: input.inputHash,
    });
    expect(stored).not.toHaveProperty('bytes');
    expect(stored).not.toHaveProperty('file');
  });
});
