export const OWNED_CONVERSATION_DELETION_PORT = Symbol('OWNED_CONVERSATION_DELETION_PORT');

export type DeleteOwnedConversationResult = 'deleted' | 'not_found';

export interface OwnedConversationDeletionPort {
  deleteOwnedConversation(
    conversationId: string,
    ownerId: string,
    deletedAt: Date,
  ): Promise<DeleteOwnedConversationResult>;
}
