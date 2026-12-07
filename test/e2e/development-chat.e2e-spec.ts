import request from 'supertest';

import {
  closeTestApplication,
  createTestApplication,
  type TestApplication,
} from '../support/create-test-application';

describe('development chat laboratory boundary', () => {
  let testApplication: TestApplication;

  beforeAll(async () => {
    testApplication = await createTestApplication();
  });
  afterAll(async () => {
    if (testApplication !== undefined) await closeTestApplication(testApplication);
  });

  it('does not expose the temporary page or context preview outside development', async () => {
    await request(testApplication.httpServer).get('/v1/dev-chat').expect(404);
    await request(testApplication.httpServer)
      .post('/v1/dev-chat/context')
      .set('X-Grimorio-Owner-Id', 'test-owner')
      .send({ message: 'Show me the prepared context.' })
      .expect(404);
    await request(testApplication.httpServer)
      .get('/v1/dev-chat/conversations/10000000-0000-4000-8000-000000000001/usage')
      .set('X-Grimorio-Owner-Id', 'test-owner')
      .expect(404);
    await request(testApplication.httpServer)
      .get('/v1/dev-chat/inference-options')
      .set('X-Grimorio-Owner-Id', 'test-owner')
      .expect(404);
    await request(testApplication.httpServer)
      .post('/v1/dev-chat/conversations/10000000-0000-4000-8000-000000000001/responses')
      .set('X-Grimorio-Owner-Id', 'test-owner')
      .send({
        clientResponseId: 'hidden',
        sourceMessageId: '20000000-0000-4000-8000-000000000001',
        mode: 'deterministic',
        model: 'gpt-5.6-luna',
      })
      .expect(404);
    await request(testApplication.httpServer)
      .delete('/v1/dev-chat/conversations/10000000-0000-4000-8000-000000000001')
      .set('X-Grimorio-Owner-Id', 'test-owner')
      .expect(404);
  });
});
