import { setTimeout as delay } from 'node:timers/promises';

import request from 'supertest';
import type { Response } from 'supertest';

import {
  closeTestApplication,
  createTestApplication,
  type TestApplication,
} from '../support/create-test-application';

async function waitForReadinessFailure(
  httpServer: TestApplication['httpServer'],
  timeoutMs = 15_000,
): Promise<Response> {
  const deadline = Date.now() + timeoutMs;

  while (Date.now() < deadline) {
    const response = await request(httpServer).get('/ready');
    if (response.status === 503) {
      return response;
    }
    await delay(250);
  }

  throw new Error(`Readiness did not report dependency failure within ${timeoutMs}ms`);
}

describe('readiness', () => {
  let testApplication: TestApplication;

  beforeAll(async () => {
    testApplication = await createTestApplication();
  });

  afterAll(async () => {
    if (testApplication !== undefined) {
      await closeTestApplication(testApplication);
    }
  });

  it('reports MongoDB as available when the dependency is healthy', async () => {
    const response = await request(testApplication.httpServer).get('/ready').expect(200);

    expect(response.body).toMatchObject({
      status: 'ok',
      info: { mongodb: { status: 'up' } },
    });
  });

  it('reports a safe service-unavailable response after MongoDB stops', async () => {
    await testApplication.mongodb.stop();

    const response = await waitForReadinessFailure(testApplication.httpServer);

    expect(response.body).toMatchObject({
      error: {
        code: 'service_unavailable',
        message: 'Service unavailable',
      },
    });
    const body = response.body as { error: { requestId: unknown } };
    expect(typeof body.error.requestId).toBe('string');
    expect(JSON.stringify(response.body)).not.toContain('mongodb://');
  });
});
