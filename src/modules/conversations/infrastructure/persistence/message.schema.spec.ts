import { model, deleteModel } from 'mongoose';

import { MessageSchema } from './message.schema';

describe('MessageSchema', () => {
  const MessageModel = model('ImageOnlyMessageSchemaSpec', MessageSchema);

  afterAll(() => {
    deleteModel('ImageOnlyMessageSchemaSpec');
  });

  it('accepts empty content only when an image attachment is present', async () => {
    const imageOnly = new MessageModel({
      _id: 'message-image-only',
      ownerId: 'owner-a',
      conversationId: 'conversation-a',
      clientMessageId: 'client-image-only',
      role: 'user',
      content: '',
      imageAttachment: {
        id: 'attachment-a',
        mediaType: 'image/png',
        byteLength: 12,
      },
      createdAt: new Date('2026-08-12T12:00:00.000Z'),
    });
    const empty = new MessageModel({
      _id: 'message-empty',
      ownerId: 'owner-a',
      conversationId: 'conversation-a',
      clientMessageId: 'client-empty',
      role: 'user',
      content: '',
      createdAt: new Date('2026-08-12T12:00:00.000Z'),
    });

    await expect(imageOnly.validate()).resolves.toBeUndefined();
    await expect(empty.validate()).rejects.toThrow(
      'A user message requires text or an image attachment',
    );
  });
});
