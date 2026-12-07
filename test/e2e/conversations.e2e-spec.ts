import request from 'supertest';

import {
  closeTestApplication,
  createTestApplication,
  type TestApplication,
} from '../support/create-test-application';

interface ConversationResponse {
  id: string;
  createdAt: string;
  updatedAt: string;
}

interface ConversationPageResponse {
  items: ConversationResponse[];
  nextCursor: string | null;
}

interface MessageResponse {
  id: string;
  conversationId: string;
  clientMessageId: string;
  role: 'user';
  content: string | null;
  imageAttachment: { id: string; mediaType: string; byteLength: number } | null;
  createdAt: string;
}

interface MessagePageResponse {
  items: MessageResponse[];
  nextCursor: string | null;
}

interface TimelinePageResponse {
  items: Array<{ id: string; role: 'user' | 'assistant'; saved: boolean }>;
  nextCursor: string | null;
}
interface TimelineContextResponse {
  items: Array<{ id: string; role: 'user' | 'assistant'; content: string | null }>;
  anchorId: string;
  olderCursor: string | null;
  newerCursor: string | null;
}

interface AssistantResponseBody {
  id: string;
  conversationId: string;
  clientResponseId: string;
  sourceMessageId: string;
  status: 'pending' | 'in_progress' | 'completed' | 'failed' | 'cancelled';
  content: string | null;
  sequence: number;
  failureCode: 'generation_failed' | null;
  createdAt: string;
  startedAt: string | null;
  finishedAt: string | null;
  saved: boolean;
}

interface ResponseEventBody {
  type: string;
  responseId: string;
  sequence: number;
  delta?: string;
  content?: string;
}

interface BootstrapResponseBody {
  conversation: ConversationResponse;
  timeline: TimelinePageResponse;
  activeResponse: AssistantResponseBody | null;
}

describe('conversation vertical slice', () => {
  let testApplication: TestApplication;

  beforeAll(async () => {
    testApplication = await createTestApplication();
  });

  afterAll(async () => {
    if (testApplication !== undefined) {
      await closeTestApplication(testApplication);
    }
  });

  it('requires an authenticated owner context', async () => {
    const response = await request(testApplication.httpServer)
      .post('/v1/conversations')
      .send({})
      .expect(401);

    expect(response.body).toMatchObject({ error: { code: 'authentication_required' } });
  });

  it('persists a private image attachment on an owned message and hides it from another owner', async () => {
    const ownerId = 'owner-image-message';
    const conversation = await request(testApplication.httpServer)
      .post('/v1/conversations')
      .set('X-Grimorio-Owner-Id', ownerId)
      .send({})
      .expect(201);
    const conversationId = (conversation.body as ConversationResponse).id;
    const bytes = Buffer.alloc(512 * 1024);
    for (let index = 0; index < bytes.length; index += 1) bytes[index] = index % 251;
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]).copy(bytes);
    const uploaded = await request(testApplication.httpServer)
      .post(`/v1/conversations/${conversationId}/image-attachments`)
      .set('X-Grimorio-Owner-Id', ownerId)
      .field('clientAttachmentId', 'image-message-1')
      .attach('image', bytes, { filename: 'scene.png', contentType: 'image/png' })
      .expect(201);
    const attachmentId = (uploaded.body as { id: string }).id;

    const message = await request(testApplication.httpServer)
      .post(`/v1/conversations/${conversationId}/messages`)
      .set('X-Grimorio-Owner-Id', ownerId)
      .send({
        clientMessageId: 'message-with-image-1',
        content: '¿Qué observas en esta imagen?',
        imageAttachmentId: attachmentId,
      })
      .expect(201);
    expect((message.body as MessageResponse).imageAttachment).toEqual({
      id: attachmentId,
      mediaType: 'image/png',
      byteLength: bytes.length,
    });

    const content = await request(testApplication.httpServer)
      .get(`/v1/conversations/${conversationId}/image-attachments/${attachmentId}/content`)
      .set('X-Grimorio-Owner-Id', ownerId)
      .buffer(true)
      .expect('Content-Type', /image\/png/u)
      .expect(200);
    expect(content.body as Buffer).toEqual(bytes);

    await request(testApplication.httpServer)
      .get(`/v1/conversations/${conversationId}/image-attachments/${attachmentId}/content`)
      .set('X-Grimorio-Owner-Id', 'owner-image-message-foreign')
      .expect(404);
    await request(testApplication.httpServer)
      .post(`/v1/conversations/${conversationId}/messages`)
      .set('X-Grimorio-Owner-Id', 'owner-image-message-foreign')
      .send({
        clientMessageId: 'foreign-message-with-image',
        content: 'foreign',
        imageAttachmentId: attachmentId,
      })
      .expect(404);

    const assistant = await request(testApplication.httpServer)
      .post(`/v1/conversations/${conversationId}/responses`)
      .set('X-Grimorio-Owner-Id', ownerId)
      .send({
        clientResponseId: 'image-response-1',
        sourceMessageId: (message.body as MessageResponse).id,
      })
      .expect(201);
    const stream = await request(testApplication.httpServer)
      .get(
        `/v1/conversations/${conversationId}/responses/${(assistant.body as AssistantResponseBody).id}/events`,
      )
      .set('X-Grimorio-Owner-Id', ownerId)
      .expect(200);
    expect(stream.text).toContain('"type":"response.completed"');
  });

  it('accepts an image-only message and rejects a completely empty turn', async () => {
    const ownerId = 'owner-image-only-message';
    const conversation = await request(testApplication.httpServer)
      .post('/v1/conversations')
      .set('X-Grimorio-Owner-Id', ownerId)
      .send({})
      .expect(201);
    const conversationId = (conversation.body as ConversationResponse).id;
    const bytes = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 0]);
    const upload = await request(testApplication.httpServer)
      .post(`/v1/conversations/${conversationId}/image-attachments`)
      .set('X-Grimorio-Owner-Id', ownerId)
      .field('clientAttachmentId', 'image-only-attachment')
      .attach('image', bytes, { filename: 'scene.png', contentType: 'image/png' })
      .expect(201);

    const message = await request(testApplication.httpServer)
      .post(`/v1/conversations/${conversationId}/messages`)
      .set('X-Grimorio-Owner-Id', ownerId)
      .send({
        clientMessageId: 'image-only-message',
        imageAttachmentId: (upload.body as { id: string }).id,
      })
      .expect(201);
    expect((message.body as MessageResponse).content).toBeNull();
    expect((message.body as MessageResponse).imageAttachment?.id).toBe(
      (upload.body as { id: string }).id,
    );

    await request(testApplication.httpServer)
      .post(`/v1/conversations/${conversationId}/messages`)
      .set('X-Grimorio-Owner-Id', ownerId)
      .send({ clientMessageId: 'empty-message' })
      .expect(400);
  });

  it('bootstraps one canonical conversation across retries and isolates owners', async () => {
    const requests = Array.from({ length: 8 }, () =>
      request(testApplication.httpServer)
        .put('/v1/bootstrap')
        .set('X-Grimorio-Owner-Id', 'owner-web-bootstrap'),
    );
    const responses = await Promise.all(requests);
    expect(responses.every(({ status }) => status === 200)).toBe(true);
    const conversationIds = responses.map(
      ({ body }) => (body as BootstrapResponseBody).conversation.id,
    );
    expect(new Set(conversationIds).size).toBe(1);
    expect((responses[0]!.body as BootstrapResponseBody).timeline).toEqual({
      items: [],
      nextCursor: null,
    });
    expect((responses[0]!.body as BootstrapResponseBody).activeResponse).toBeNull();

    const foreign = await request(testApplication.httpServer)
      .put('/v1/bootstrap')
      .set('X-Grimorio-Owner-Id', 'owner-web-bootstrap-foreign')
      .expect(200);
    expect((foreign.body as BootstrapResponseBody).conversation.id).not.toBe(conversationIds[0]);

    const rejected = await request(testApplication.httpServer)
      .put('/v1/bootstrap')
      .set('X-Grimorio-Owner-Id', 'owner-web-bootstrap')
      .send({ conversationId: conversationIds[0] })
      .expect(400);
    expect(rejected.body).toMatchObject({ error: { code: 'validation_failed' } });
  });

  it('creates and retrieves a conversation only for its owner', async () => {
    const created = await createConversation('owner-a');

    const owned = await request(testApplication.httpServer)
      .get(`/v1/conversations/${created.id}`)
      .set('X-Grimorio-Owner-Id', 'owner-a')
      .expect(200);
    expect(owned.body).toEqual(created);

    const foreign = await request(testApplication.httpServer)
      .get(`/v1/conversations/${created.id}`)
      .set('X-Grimorio-Owner-Id', 'owner-b')
      .expect(404);
    expect(foreign.body).toMatchObject({
      error: { code: 'conversation_not_found', message: 'Conversation not found' },
    });
    expect(JSON.stringify(foreign.body)).not.toContain('owner-a');
  });

  it('returns the original message for an equivalent retry and rejects semantic reuse', async () => {
    const conversation = await createConversation('owner-idempotent');
    const input = { clientMessageId: 'client-message-1', content: 'hello Grimorio' };

    const created = await request(testApplication.httpServer)
      .post(`/v1/conversations/${conversation.id}/messages`)
      .set('X-Grimorio-Owner-Id', 'owner-idempotent')
      .send(input)
      .expect(201);
    const retried = await request(testApplication.httpServer)
      .post(`/v1/conversations/${conversation.id}/messages`)
      .set('X-Grimorio-Owner-Id', 'owner-idempotent')
      .send(input)
      .expect(200);

    expect(retried.body).toEqual(created.body);

    const conflict = await request(testApplication.httpServer)
      .post(`/v1/conversations/${conversation.id}/messages`)
      .set('X-Grimorio-Owner-Id', 'owner-idempotent')
      .send({ ...input, content: 'different meaning' })
      .expect(409);
    expect(conflict.body).toMatchObject({ error: { code: 'idempotency_conflict' } });
  });

  it('does not allow a foreign owner to append or list messages', async () => {
    const conversation = await createConversation('owner-private');

    for (const method of ['post', 'get'] as const) {
      const pending = request(testApplication.httpServer)
        [method](`/v1/conversations/${conversation.id}/messages`)
        .set('X-Grimorio-Owner-Id', 'owner-foreign');
      const response =
        method === 'post'
          ? await pending.send({ clientMessageId: 'foreign-message', content: 'forbidden' })
          : await pending;
      expect(response.status).toBe(404);
      expect(response.body).toMatchObject({ error: { code: 'conversation_not_found' } });
    }
  });

  it('pages messages with an opaque cursor without duplicates or omissions', async () => {
    const conversation = await createConversation('owner-pages');
    const created: MessageResponse[] = [];
    for (let index = 1; index <= 3; index += 1) {
      const response = await request(testApplication.httpServer)
        .post(`/v1/conversations/${conversation.id}/messages`)
        .set('X-Grimorio-Owner-Id', 'owner-pages')
        .send({ clientMessageId: `page-${index}`, content: `message ${index}` })
        .expect(201);
      created.push(response.body as MessageResponse);
    }

    const first = await request(testApplication.httpServer)
      .get(`/v1/conversations/${conversation.id}/messages`)
      .query({ limit: 2 })
      .set('X-Grimorio-Owner-Id', 'owner-pages')
      .expect(200);
    const firstPage = first.body as MessagePageResponse;
    expect(firstPage.items).toHaveLength(2);
    expect(typeof firstPage.nextCursor).toBe('string');

    const second = await request(testApplication.httpServer)
      .get(`/v1/conversations/${conversation.id}/messages`)
      .query({ limit: 2, after: firstPage.nextCursor })
      .set('X-Grimorio-Owner-Id', 'owner-pages')
      .expect(200);
    const secondPage = second.body as MessagePageResponse;
    expect(secondPage.items).toHaveLength(1);
    expect(secondPage.nextCursor).toBeNull();

    const pagedIds = [...firstPage.items, ...secondPage.items].map((message) => message.id);
    expect(new Set(pagedIds)).toEqual(new Set(created.map((message) => message.id)));
  });

  it('returns the newest timeline page first and uses the cursor to load older items', async () => {
    const conversation = await createConversation('owner-mobile-read');
    const first = await appendMessage(conversation.id, 'owner-mobile-read', {
      clientMessageId: 'mobile-read-message',
      content: 'first timeline turn',
    });
    const second = await appendMessage(conversation.id, 'owner-mobile-read', {
      clientMessageId: 'mobile-read-message-2',
      content: 'second timeline turn',
    });
    const third = await appendMessage(conversation.id, 'owner-mobile-read', {
      clientMessageId: 'mobile-read-message-3',
      content: 'third timeline turn',
    });
    const listed = await request(testApplication.httpServer)
      .get('/v1/conversations')
      .set('X-Grimorio-Owner-Id', 'owner-mobile-read')
      .expect(200);
    const page = listed.body as ConversationPageResponse;
    const listedConversation = page.items.find((item) => item.id === conversation.id);
    expect(listedConversation?.updatedAt).toEqual(expect.any(String));

    const timeline = await request(testApplication.httpServer)
      .get(`/v1/conversations/${conversation.id}/timeline`)
      .query({ limit: 2 })
      .set('X-Grimorio-Owner-Id', 'owner-mobile-read')
      .expect(200);
    const timelinePage = timeline.body as TimelinePageResponse;
    expect(timelinePage.items.map((item) => item.id)).toEqual([third.id, second.id]);
    expect(typeof timelinePage.nextCursor).toBe('string');

    const older = await request(testApplication.httpServer)
      .get(`/v1/conversations/${conversation.id}/timeline`)
      .query({ limit: 2, after: timelinePage.nextCursor })
      .set('X-Grimorio-Owner-Id', 'owner-mobile-read')
      .expect(200);
    const olderPage = older.body as TimelinePageResponse;
    expect(olderPage.items.map((item) => item.id)).toEqual([first.id]);
    expect(olderPage.nextCursor).toBeNull();

    const foreign = await request(testApplication.httpServer)
      .get(`/v1/conversations/${conversation.id}/timeline`)
      .set('X-Grimorio-Owner-Id', 'owner-mobile-read-foreign')
      .expect(404);
    expect(foreign.body).toMatchObject({ error: { code: 'conversation_not_found' } });
  });

  it('resolves and paginates an owned chronological window around a response anchor', async () => {
    const ownerId = 'owner-timeline-context';
    const conversation = await createConversation(ownerId);
    await appendMessage(conversation.id, ownerId, {
      clientMessageId: 'context-old-1',
      content: 'old one',
    });
    const source = await appendMessage(conversation.id, ownerId, {
      clientMessageId: 'context-source',
      content: 'anchor source',
    });
    const created = await request(testApplication.httpServer)
      .post(`/v1/conversations/${conversation.id}/responses`)
      .set('X-Grimorio-Owner-Id', ownerId)
      .send({ clientResponseId: 'context-response', sourceMessageId: source.id })
      .expect(201);
    const anchor = created.body as AssistantResponseBody;
    await request(testApplication.httpServer)
      .get(`/v1/conversations/${conversation.id}/responses/${anchor.id}/events`)
      .set('X-Grimorio-Owner-Id', ownerId)
      .expect(200);
    const newerOne = await appendMessage(conversation.id, ownerId, {
      clientMessageId: 'context-new-1',
      content: 'new one',
    });
    const newerTwo = await appendMessage(conversation.id, ownerId, {
      clientMessageId: 'context-new-2',
      content: 'new two',
    });

    const initial = await request(testApplication.httpServer)
      .get(`/v1/conversations/${conversation.id}/timeline/context`)
      .query({ responseId: anchor.id, limit: 3 })
      .set('X-Grimorio-Owner-Id', ownerId)
      .expect(200);
    const context = initial.body as TimelineContextResponse;
    expect(context.anchorId).toBe(anchor.id);
    expect(context.items.map(({ id }) => id)).toEqual([source.id, anchor.id, newerOne.id]);
    expect(context.olderCursor).toEqual(expect.any(String));
    expect(context.newerCursor).toEqual(expect.any(String));

    const older = await request(testApplication.httpServer)
      .get(`/v1/conversations/${conversation.id}/timeline/context`)
      .query({ responseId: anchor.id, limit: 3, cursor: context.olderCursor })
      .set('X-Grimorio-Owner-Id', ownerId)
      .expect(200);
    const newer = await request(testApplication.httpServer)
      .get(`/v1/conversations/${conversation.id}/timeline/context`)
      .query({ responseId: anchor.id, limit: 3, cursor: context.newerCursor })
      .set('X-Grimorio-Owner-Id', ownerId)
      .expect(200);
    expect((older.body as TimelineContextResponse).items.map(({ id }) => id)).not.toContain(
      source.id,
    );
    expect((newer.body as TimelineContextResponse).items.map(({ id }) => id)).toEqual([
      newerTwo.id,
    ]);

    const foreign = await request(testApplication.httpServer)
      .get(`/v1/conversations/${conversation.id}/timeline/context`)
      .query({ responseId: anchor.id })
      .set('X-Grimorio-Owner-Id', 'owner-timeline-context-foreign')
      .expect(404);
    expect(foreign.body).toMatchObject({ error: { code: 'assistant_response_not_found' } });

    const anotherConversation = await createConversation(ownerId);
    for (const query of [
      { conversationId: anotherConversation.id, responseId: anchor.id },
      {
        conversationId: conversation.id,
        responseId: '70000000-0000-4000-8000-000000000099',
      },
    ]) {
      const unavailable = await request(testApplication.httpServer)
        .get(`/v1/conversations/${query.conversationId}/timeline/context`)
        .query({ responseId: query.responseId })
        .set('X-Grimorio-Owner-Id', ownerId)
        .expect(404);
      expect(unavailable.body).toMatchObject({
        error: { code: 'assistant_response_not_found' },
      });
    }

    await request(testApplication.httpServer)
      .get(`/v1/conversations/${conversation.id}/timeline/context`)
      .query({ responseId: anchor.id })
      .set('X-Grimorio-Owner-Id', ownerId)
      .expect(200);
    await request(testApplication.httpServer)
      .get(`/v1/conversations/${conversation.id}/timeline/context`)
      .query({ responseId: anchor.id, limit: 1 })
      .set('X-Grimorio-Owner-Id', ownerId)
      .expect(200);
    await request(testApplication.httpServer)
      .get(`/v1/conversations/${conversation.id}/timeline/context`)
      .query({ responseId: anchor.id, limit: 100 })
      .set('X-Grimorio-Owner-Id', ownerId)
      .expect(200);
    for (const limit of [0, 101]) {
      await request(testApplication.httpServer)
        .get(`/v1/conversations/${conversation.id}/timeline/context`)
        .query({ responseId: anchor.id, limit })
        .set('X-Grimorio-Owner-Id', ownerId)
        .expect(400);
    }

    const invalid = await request(testApplication.httpServer)
      .get(`/v1/conversations/${conversation.id}/timeline/context`)
      .query({ responseId: anchor.id, cursor: 'invalid' })
      .set('X-Grimorio-Owner-Id', ownerId)
      .expect(400);
    expect(invalid.body).toMatchObject({ error: { code: 'invalid_cursor' } });
  });

  it('rejects malformed cursors and unknown request properties', async () => {
    const conversation = await createConversation('owner-validation');

    const cursor = await request(testApplication.httpServer)
      .get(`/v1/conversations/${conversation.id}/messages`)
      .query({ after: 'not-a-cursor' })
      .set('X-Grimorio-Owner-Id', 'owner-validation')
      .expect(400);
    expect(cursor.body).toMatchObject({ error: { code: 'invalid_cursor' } });

    const unknown = await request(testApplication.httpServer)
      .post(`/v1/conversations/${conversation.id}/messages`)
      .set('X-Grimorio-Owner-Id', 'owner-validation')
      .send({ clientMessageId: 'known', content: 'valid', unexpected: true })
      .expect(400);
    expect(unknown.body).toMatchObject({ error: { code: 'validation_failed' } });
  });

  it('streams a durable deterministic assistant response with stable ordered SSE events', async () => {
    const conversation = await createConversation('owner-response');
    const message = await appendMessage(conversation.id, 'owner-response', {
      clientMessageId: 'response-source-1',
      content: 'organize these notes',
    });
    const input = { clientResponseId: 'client-response-1', sourceMessageId: message.id };
    const created = await request(testApplication.httpServer)
      .post(`/v1/conversations/${conversation.id}/responses`)
      .set('X-Grimorio-Owner-Id', 'owner-response')
      .send(input)
      .expect(201);
    const response = created.body as AssistantResponseBody;
    expect(response).toMatchObject({
      conversationId: conversation.id,
      sourceMessageId: message.id,
      status: 'pending',
      sequence: 0,
      content: null,
    });

    const retry = await request(testApplication.httpServer)
      .post(`/v1/conversations/${conversation.id}/responses`)
      .set('X-Grimorio-Owner-Id', 'owner-response')
      .send(input)
      .expect(200);
    expect(retry.body).toEqual(created.body);

    const stream = await request(testApplication.httpServer)
      .get(`/v1/conversations/${conversation.id}/responses/${response.id}/events`)
      .set('X-Grimorio-Owner-Id', 'owner-response')
      .expect('Content-Type', /text\/event-stream/u)
      .expect(200);
    const events = parseSseEvents(stream.text);
    expect(events.map((event) => event.type)).toEqual([
      'response.started',
      'response.delta',
      'response.delta',
      'response.delta',
      'response.completed',
    ]);
    expect(events.map((event) => event.sequence)).toEqual([1, 2, 3, 4, 5]);
    expect(events.at(-1)?.content).toBe(
      'Deterministic assistant response to: organize these notes',
    );

    const durable = await request(testApplication.httpServer)
      .get(`/v1/conversations/${conversation.id}/responses/${response.id}`)
      .set('X-Grimorio-Owner-Id', 'owner-response')
      .expect(200);
    expect(durable.body).toMatchObject({
      status: 'completed',
      sequence: 5,
      content: 'Deterministic assistant response to: organize these notes',
    });

    const laterMessage = await appendMessage(conversation.id, 'owner-response', {
      clientMessageId: 'response-source-2',
      content: 'a different source message',
    });
    const conflict = await request(testApplication.httpServer)
      .post(`/v1/conversations/${conversation.id}/responses`)
      .set('X-Grimorio-Owner-Id', 'owner-response')
      .send({ ...input, sourceMessageId: laterMessage.id })
      .expect(409);
    expect(conflict.body).toMatchObject({ error: { code: 'idempotency_conflict' } });
  });

  it('cancels responses idempotently and hides response state from foreign owners', async () => {
    const conversation = await createConversation('owner-cancel');
    const sourceMessage = await appendMessage(conversation.id, 'owner-cancel', {
      clientMessageId: 'cancel-source-1',
      content: 'cancel this response',
    });
    const created = await request(testApplication.httpServer)
      .post(`/v1/conversations/${conversation.id}/responses`)
      .set('X-Grimorio-Owner-Id', 'owner-cancel')
      .send({ clientResponseId: 'client-response-cancel', sourceMessageId: sourceMessage.id })
      .expect(201);
    const response = created.body as AssistantResponseBody;

    const foreignCreate = await request(testApplication.httpServer)
      .post(`/v1/conversations/${conversation.id}/responses`)
      .set('X-Grimorio-Owner-Id', 'owner-foreign')
      .send({
        clientResponseId: 'foreign-response',
        sourceMessageId: '20000000-0000-4000-8000-000000000099',
      })
      .expect(404);
    expect(foreignCreate.body).toMatchObject({ error: { code: 'conversation_not_found' } });

    for (const path of [
      `/v1/conversations/${conversation.id}/responses/${response.id}`,
      `/v1/conversations/${conversation.id}/responses/${response.id}/events`,
      `/v1/conversations/${conversation.id}/responses/${response.id}/cancel`,
    ]) {
      const foreign = path.endsWith('/cancel')
        ? await request(testApplication.httpServer)
            .post(path)
            .set('X-Grimorio-Owner-Id', 'owner-foreign')
        : await request(testApplication.httpServer)
            .get(path)
            .set('X-Grimorio-Owner-Id', 'owner-foreign');
      expect(foreign.status).toBe(404);
      expect(foreign.body).toMatchObject({ error: { code: 'response_not_found' } });
    }

    const firstCancel = await request(testApplication.httpServer)
      .post(`/v1/conversations/${conversation.id}/responses/${response.id}/cancel`)
      .set('X-Grimorio-Owner-Id', 'owner-cancel')
      .expect(200);
    const secondCancel = await request(testApplication.httpServer)
      .post(`/v1/conversations/${conversation.id}/responses/${response.id}/cancel`)
      .set('X-Grimorio-Owner-Id', 'owner-cancel')
      .expect(200);
    expect(firstCancel.body).toMatchObject({ status: 'cancelled', sequence: 1, content: null });
    expect(secondCancel.body).toEqual(firstCancel.body);

    const terminalStream = await request(testApplication.httpServer)
      .get(`/v1/conversations/${conversation.id}/responses/${response.id}/events`)
      .set('X-Grimorio-Owner-Id', 'owner-cancel')
      .expect(200);
    expect(parseSseEvents(terminalStream.text).map((event) => event.type)).toEqual([
      'response.cancelled',
    ]);
  });

  it('rejects a second active response and exposes the active state through bootstrap', async () => {
    const bootstrap = await request(testApplication.httpServer)
      .put('/v1/bootstrap')
      .set('X-Grimorio-Owner-Id', 'owner-active-web-response')
      .expect(200);
    const conversation = (bootstrap.body as BootstrapResponseBody).conversation;
    const firstSource = await appendMessage(conversation.id, 'owner-active-web-response', {
      clientMessageId: 'active-web-source-1',
      content: 'first active response',
    });
    const secondSource = await appendMessage(conversation.id, 'owner-active-web-response', {
      clientMessageId: 'active-web-source-2',
      content: 'second active response',
    });

    const attempts = await Promise.all([
      request(testApplication.httpServer)
        .post(`/v1/conversations/${conversation.id}/responses`)
        .set('X-Grimorio-Owner-Id', 'owner-active-web-response')
        .send({ clientResponseId: 'active-web-response-1', sourceMessageId: firstSource.id }),
      request(testApplication.httpServer)
        .post(`/v1/conversations/${conversation.id}/responses`)
        .set('X-Grimorio-Owner-Id', 'owner-active-web-response')
        .send({ clientResponseId: 'active-web-response-2', sourceMessageId: secondSource.id }),
    ]);
    expect(attempts.map(({ status }) => status).sort()).toEqual([201, 409]);
    const conflict = attempts.find(({ status }) => status === 409)!;
    expect(conflict.body).toMatchObject({ error: { code: 'response_already_active' } });
    const created = attempts.find(({ status }) => status === 201)!;

    const recovered = await request(testApplication.httpServer)
      .put('/v1/bootstrap')
      .set('X-Grimorio-Owner-Id', 'owner-active-web-response')
      .expect(200);
    expect((recovered.body as BootstrapResponseBody).activeResponse).toMatchObject({
      id: (created.body as AssistantResponseBody).id,
      status: 'pending',
    });

    await request(testApplication.httpServer)
      .post(
        `/v1/conversations/${conversation.id}/responses/${(created.body as AssistantResponseBody).id}/cancel`,
      )
      .set('X-Grimorio-Owner-Id', 'owner-active-web-response')
      .expect(200);
    const afterCancel = await request(testApplication.httpServer)
      .put('/v1/bootstrap')
      .set('X-Grimorio-Owner-Id', 'owner-active-web-response')
      .expect(200);
    expect((afterCancel.body as BootstrapResponseBody).activeResponse).toBeNull();
  });

  it('requires a source message identifier and rejects unavailable or cross-conversation sources', async () => {
    const conversation = await createConversation('owner-empty-response');

    const missingSource = await request(testApplication.httpServer)
      .post(`/v1/conversations/${conversation.id}/responses`)
      .set('X-Grimorio-Owner-Id', 'owner-empty-response')
      .send({ clientResponseId: 'client-response-empty' })
      .expect(400);

    expect(missingSource.body).toMatchObject({ error: { code: 'validation_failed' } });

    const result = await request(testApplication.httpServer)
      .post(`/v1/conversations/${conversation.id}/responses`)
      .set('X-Grimorio-Owner-Id', 'owner-empty-response')
      .send({
        clientResponseId: 'client-response-empty',
        sourceMessageId: '20000000-0000-4000-8000-000000000099',
      })
      .expect(404);

    expect(result.body).toMatchObject({ error: { code: 'response_source_message_not_found' } });

    const otherConversation = await createConversation('owner-empty-response');
    const crossConversationSource = await appendMessage(
      otherConversation.id,
      'owner-empty-response',
      {
        clientMessageId: 'cross-conversation-source',
        content: 'belongs to another owned conversation',
      },
    );
    const crossConversation = await request(testApplication.httpServer)
      .post(`/v1/conversations/${conversation.id}/responses`)
      .set('X-Grimorio-Owner-Id', 'owner-empty-response')
      .send({
        clientResponseId: 'cross-conversation-response',
        sourceMessageId: crossConversationSource.id,
      })
      .expect(404);
    expect(crossConversation.body).toMatchObject({
      error: { code: 'response_source_message_not_found' },
    });
  });

  it('saves, lists, projects, and removes completed responses without cross-owner access', async () => {
    const ownerId = 'owner-saved-response';
    const conversation = await createConversation(ownerId);
    const source = await appendMessage(conversation.id, ownerId, {
      clientMessageId: 'saved-source',
      content: 'important answer',
    });
    const created = await request(testApplication.httpServer)
      .post(`/v1/conversations/${conversation.id}/responses`)
      .set('X-Grimorio-Owner-Id', ownerId)
      .send({ clientResponseId: 'saved-response', sourceMessageId: source.id })
      .expect(201);
    const response = created.body as AssistantResponseBody;
    expect(response.saved).toBe(false);

    const pending = await request(testApplication.httpServer)
      .put(`/v1/conversations/${conversation.id}/responses/${response.id}/saved`)
      .set('X-Grimorio-Owner-Id', ownerId)
      .expect(409);
    expect(pending.body).toMatchObject({ error: { code: 'response_not_completed' } });

    await request(testApplication.httpServer)
      .get(`/v1/conversations/${conversation.id}/responses/${response.id}/events`)
      .set('X-Grimorio-Owner-Id', ownerId)
      .expect(200);

    const first = await request(testApplication.httpServer)
      .put(`/v1/conversations/${conversation.id}/responses/${response.id}/saved`)
      .set('X-Grimorio-Owner-Id', ownerId)
      .expect(200);
    const retry = await request(testApplication.httpServer)
      .put(`/v1/conversations/${conversation.id}/responses/${response.id}/saved`)
      .set('X-Grimorio-Owner-Id', ownerId)
      .expect(200);
    expect(retry.body).toEqual(first.body);

    const durable = await request(testApplication.httpServer)
      .get(`/v1/conversations/${conversation.id}/responses/${response.id}`)
      .set('X-Grimorio-Owner-Id', ownerId)
      .expect(200);
    expect(durable.body).toMatchObject({ id: response.id, saved: true });

    const timeline = await request(testApplication.httpServer)
      .get(`/v1/conversations/${conversation.id}/timeline`)
      .set('X-Grimorio-Owner-Id', ownerId)
      .expect(200);
    expect((timeline.body as TimelinePageResponse).items).toContainEqual(
      expect.objectContaining({ id: response.id, role: 'assistant', saved: true }),
    );

    const listed = await request(testApplication.httpServer)
      .get('/v1/saved-responses?limit=50')
      .set('X-Grimorio-Owner-Id', ownerId)
      .expect(200);
    expect(listed.body).toEqual({
      items: [
        expect.objectContaining({
          responseId: response.id,
          conversationId: conversation.id,
          content: 'Deterministic assistant response to: important answer',
        }),
      ],
      nextCursor: null,
    });

    for (const method of ['put', 'delete'] as const) {
      const foreign = await request(testApplication.httpServer)
        [method](`/v1/conversations/${conversation.id}/responses/${response.id}/saved`)
        .set('X-Grimorio-Owner-Id', 'owner-saved-foreign');
      expect(foreign.status).toBe(404);
      expect(foreign.body).toMatchObject({ error: { code: 'response_not_found' } });
    }
    const foreignList = await request(testApplication.httpServer)
      .get('/v1/saved-responses')
      .set('X-Grimorio-Owner-Id', 'owner-saved-foreign')
      .expect(200);
    expect(foreignList.body).toEqual({ items: [], nextCursor: null });

    const removed = await request(testApplication.httpServer)
      .delete(`/v1/conversations/${conversation.id}/responses/${response.id}/saved`)
      .set('X-Grimorio-Owner-Id', ownerId)
      .expect(200);
    const removedRetry = await request(testApplication.httpServer)
      .delete(`/v1/conversations/${conversation.id}/responses/${response.id}/saved`)
      .set('X-Grimorio-Owner-Id', ownerId)
      .expect(200);
    expect(removed.body).toEqual({
      responseId: response.id,
      conversationId: conversation.id,
      saved: false,
      savedAt: null,
    });
    expect(removedRetry.body).toEqual(removed.body);
  });

  async function createConversation(ownerId: string): Promise<ConversationResponse> {
    const response = await request(testApplication.httpServer)
      .post('/v1/conversations')
      .set('X-Grimorio-Owner-Id', ownerId)
      .send({})
      .expect(201);
    return response.body as ConversationResponse;
  }

  async function appendMessage(
    conversationId: string,
    ownerId: string,
    input: { clientMessageId: string; content: string },
  ): Promise<MessageResponse> {
    const response = await request(testApplication.httpServer)
      .post(`/v1/conversations/${conversationId}/messages`)
      .set('X-Grimorio-Owner-Id', ownerId)
      .send(input)
      .expect(201);
    return response.body as MessageResponse;
  }

  function parseSseEvents(body: string): ResponseEventBody[] {
    return body
      .split('\n')
      .filter((line) => line.startsWith('data: '))
      .map((line) => JSON.parse(line.slice('data: '.length)) as ResponseEventBody);
  }
});
