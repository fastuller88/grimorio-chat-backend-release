import type { Conversation } from '../domain/conversation';
import type { ConversationImageAttachment } from '../domain/image-attachment';
import { CreateImageAttachmentUseCase } from './create-image-attachment.use-case';
import { ConversationNotFoundError } from './conversation.errors';
import type { ConversationRepository } from './ports/conversation-repository';
import type { ImageAttachmentRepository } from './ports/image-attachment-repository';

describe('CreateImageAttachmentUseCase', () => {
  const conversation = {
    id: 'conversation-1',
    ownerId: 'owner-a',
    createdAt: new Date('2026-08-12T00:00:00.000Z'),
  } as Conversation;

  it('persists owned bytes with a digest and clears the request buffer', async () => {
    const bytes = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
    const attachments = {
      create: jest.fn((attachment: ConversationImageAttachment) =>
        Promise.resolve({ outcome: 'created' as const, attachment }),
      ),
    } as unknown as ImageAttachmentRepository;
    const useCase = new CreateImageAttachmentUseCase(
      { findOwnedById: () => Promise.resolve(conversation) } as unknown as ConversationRepository,
      attachments,
      { generate: () => 'attachment-1' },
      { now: () => new Date('2026-08-12T01:00:00.000Z') },
    );

    const result = await useCase.execute({
      ownerId: 'owner-a',
      conversationId: conversation.id,
      clientAttachmentId: 'client-1',
      mediaType: 'image/png',
      bytes,
    });

    expect(result.created).toBe(true);
    expect(result.attachment).toMatchObject({
      id: 'attachment-1',
      sha256: '4c4b6a3be1314ab86138bef4314dde022e600960d8689a2c8f8631802d20dab6',
      byteLength: 8,
    });
    expect(bytes.equals(Buffer.alloc(8))).toBe(true);
  });

  it('uses the same not-found behavior for a foreign conversation', async () => {
    const useCase = new CreateImageAttachmentUseCase(
      { findOwnedById: () => Promise.resolve(null) } as unknown as ConversationRepository,
      {} as ImageAttachmentRepository,
      { generate: () => 'attachment-1' },
      { now: () => new Date() },
    );
    await expect(
      useCase.execute({
        ownerId: 'owner-b',
        conversationId: 'conversation-1',
        clientAttachmentId: 'client-1',
        mediaType: 'image/png',
        bytes: Buffer.alloc(8),
      }),
    ).rejects.toBeInstanceOf(ConversationNotFoundError);
  });
});
