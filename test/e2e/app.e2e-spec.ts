import { Controller, Get } from '@nestjs/common';
import request from 'supertest';

import {
  closeTestApplication,
  createTestApplication,
  type TestApplication,
} from '../support/create-test-application';

@Controller('test-error')
class TestErrorController {
  @Get()
  fail(): never {
    throw new Error('sensitive internal detail');
  }
}

describe('application smoke', () => {
  let testApplication: TestApplication;

  beforeAll(async () => {
    testApplication = await createTestApplication([TestErrorController], {
      corsAllowedOrigins: ['http://localhost:4173'],
    });
  });

  afterAll(async () => {
    if (testApplication !== undefined) {
      await closeTestApplication(testApplication);
    }
  });

  it('starts and serves the liveness endpoint', async () => {
    const response = await request(testApplication.httpServer).get('/health').expect(200);

    expect(response.body).toEqual({ status: 'ok', service: 'grimorio-backend' });
  });

  it('preserves a safe client correlation identifier', async () => {
    const response = await request(testApplication.httpServer)
      .get('/health')
      .set('X-Request-Id', 'ios-retry-123')
      .expect(200);

    expect(response.headers['x-request-id']).toBe('ios-retry-123');
  });

  it('does not expose an unexpected error detail', async () => {
    const response = await request(testApplication.httpServer).get('/v1/test-error').expect(500);

    expect(response.body).toMatchObject({
      error: { code: 'internal_error', message: 'Internal server error' },
    });
    expect(JSON.stringify(response.body)).not.toContain('sensitive internal detail');
  });

  it('permits the configured web origin to preflight authenticated bootstrap', async () => {
    const response = await request(testApplication.httpServer)
      .options('/v1/bootstrap')
      .set('Origin', 'http://localhost:4173')
      .set('Access-Control-Request-Method', 'PUT')
      .set('Access-Control-Request-Headers', 'authorization,content-type')
      .expect(204);

    expect(response.headers['access-control-allow-origin']).toBe('http://localhost:4173');
    expect(response.headers['access-control-allow-methods']).toContain('PUT');
    expect(response.headers['access-control-allow-headers']).toContain('Authorization');
    expect(response.headers['access-control-allow-headers']).toContain('Content-Type');
    expect(response.headers['access-control-allow-credentials']).toBeUndefined();
  });

  it('does not grant CORS access to an origin outside the allowlist', async () => {
    const response = await request(testApplication.httpServer)
      .options('/v1/bootstrap')
      .set('Origin', 'https://untrusted.example')
      .set('Access-Control-Request-Method', 'PUT')
      .set('Access-Control-Request-Headers', 'authorization,content-type')
      .expect(204);

    expect(response.headers['access-control-allow-origin']).toBeUndefined();
  });
});
