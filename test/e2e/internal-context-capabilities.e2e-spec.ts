import request from 'supertest';

import {
  closeTestApplication,
  createTestApplication,
  type TestApplication,
} from '../support/create-test-application';

describe('internal context capability boundary', () => {
  let testApplication: TestApplication;

  beforeAll(async () => {
    testApplication = await createTestApplication();
  });

  afterAll(async () => {
    if (testApplication !== undefined) await closeTestApplication(testApplication);
  });

  it.each([
    ['get', '/v1/memories'],
    ['post', '/v1/memories'],
    ['get', '/v1/memories/export'],
    ['post', '/v1/grimorio/documents'],
    ['get', '/v1/grimorio/releases/current'],
    ['post', '/v1/grimorio/retrieval/preview'],
  ] as const)('does not expose %s %s over the public HTTP boundary', async (method, path) => {
    const response = await request(testApplication.httpServer)[method](path).expect(404);

    expect(response.body).toMatchObject({ error: { code: 'resource_not_found' } });
  });
});
