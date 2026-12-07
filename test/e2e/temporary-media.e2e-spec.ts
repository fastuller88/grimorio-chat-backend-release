import request from 'supertest';
import type SupertestRequest from 'supertest/lib/test';

import {
  closeTestApplication,
  createTestApplication,
  type TestApplication,
} from '../support/create-test-application';

const WEBM_BYTES = Buffer.from([0x1a, 0x45, 0xdf, 0xa3, 0x01, 0x02, 0x03]);
const PNG_BYTES = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 0]);

describe('temporary media HTTP boundary', () => {
  let testApplication: TestApplication;

  beforeAll(async () => {
    testApplication = await createTestApplication();
  });

  afterAll(async () => {
    await closeTestApplication(testApplication);
  });

  it('requires authentication before accepting media', async () => {
    const response = await request(testApplication.httpServer)
      .post('/v1/audio-transcriptions')
      .field('clientTranscriptionId', 'audio-auth')
      .attach('audio', WEBM_BYTES, { filename: 'voice.webm', contentType: 'audio/webm' })
      .expect(401);

    expect(response.body).toMatchObject({ error: { code: 'authentication_required' } });
  });

  it('returns editable transcription text and makes equivalent retries idempotent', async () => {
    const send = (): SupertestRequest =>
      request(testApplication.httpServer)
        .post('/v1/audio-transcriptions')
        .set('X-Grimorio-Owner-Id', 'owner-media-audio')
        .field('clientTranscriptionId', 'audio-request-1')
        .field('language', 'es')
        .attach('audio', WEBM_BYTES, { filename: 'voice.webm', contentType: 'audio/webm' });

    const created = await send().expect(200);
    const retry = await send().expect(200);
    expect(created.body).toEqual({ text: 'Transcripción sintética para pruebas.' });
    expect(retry.body).toEqual(created.body);
  });

  it('rejects client identifier reuse with different audio without enumerating another owner', async () => {
    const changed = Buffer.from([...WEBM_BYTES, 0x04]);
    const conflict = await request(testApplication.httpServer)
      .post('/v1/audio-transcriptions')
      .set('X-Grimorio-Owner-Id', 'owner-media-audio')
      .field('clientTranscriptionId', 'audio-request-1')
      .field('language', 'es')
      .attach('audio', changed, { filename: 'changed.webm', contentType: 'audio/webm' })
      .expect(409);
    expect(conflict.body).toMatchObject({ error: { code: 'idempotency_conflict' } });

    await request(testApplication.httpServer)
      .post('/v1/audio-transcriptions')
      .set('X-Grimorio-Owner-Id', 'owner-media-foreign')
      .field('clientTranscriptionId', 'audio-request-1')
      .attach('audio', changed, { filename: 'foreign.webm', contentType: 'audio/webm' })
      .expect(200);
  });

  it('returns editable image interpretation text and rejects spoofed file content', async () => {
    const interpreted = await request(testApplication.httpServer)
      .post('/v1/image-interpretations')
      .set('X-Grimorio-Owner-Id', 'owner-media-image')
      .field('clientInterpretationId', 'image-request-1')
      .field('instruction', 'Describe únicamente lo visible')
      .attach('image', PNG_BYTES, { filename: 'scene.png', contentType: 'image/png' })
      .expect(200);
    expect(interpreted.body).toEqual({
      text: 'Interpretación sintética de la imagen para pruebas.',
    });

    const invalid = await request(testApplication.httpServer)
      .post('/v1/image-interpretations')
      .set('X-Grimorio-Owner-Id', 'owner-media-image')
      .field('clientInterpretationId', 'image-request-invalid')
      .attach('image', Buffer.from('not an image'), {
        filename: 'fake.png',
        contentType: 'image/png',
      })
      .expect(400);
    expect(invalid.body).toMatchObject({ error: { code: 'invalid_image' } });
  });
});
