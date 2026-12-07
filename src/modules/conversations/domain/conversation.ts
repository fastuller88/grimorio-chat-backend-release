export interface Conversation {
  id: string;
  ownerId: string;
  grimorioId?: string;
  isCanonical?: boolean;
  createdAt: Date;
  updatedAt?: Date;
}
