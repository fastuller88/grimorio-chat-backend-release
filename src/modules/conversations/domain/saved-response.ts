export interface SavedResponse {
  ownerId: string;
  conversationId: string;
  responseId: string;
  savedAt: Date;
}

export interface SavedResponseItem {
  responseId: string;
  conversationId: string;
  content: string;
  createdAt: Date;
  savedAt: Date;
}
