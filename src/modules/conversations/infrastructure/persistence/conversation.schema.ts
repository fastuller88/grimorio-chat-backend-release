import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';

@Schema({ collection: 'conversations', versionKey: false })
export class ConversationDocument {
  @Prop({ type: String, required: true })
  _id!: string;

  @Prop({ type: String, required: true, index: true })
  ownerId!: string;

  @Prop({ type: String })
  grimorioId?: string;

  @Prop({ type: Boolean, required: true, default: false })
  isCanonical!: boolean;

  @Prop({ type: Date, required: true })
  createdAt!: Date;

  @Prop({ type: Date, required: true })
  updatedAt!: Date;

  @Prop({ type: Date, default: null })
  deletedAt!: Date | null;
}

export type ConversationHydratedDocument = HydratedDocument<ConversationDocument>;
export const ConversationSchema = SchemaFactory.createForClass(ConversationDocument);
export const CANONICAL_CONVERSATION_INDEX_NAME = 'one_canonical_conversation_per_owner';
ConversationSchema.index({ ownerId: 1, updatedAt: -1, _id: -1 });
ConversationSchema.index({ ownerId: 1, grimorioId: 1, _id: 1 });
ConversationSchema.index(
  { ownerId: 1 },
  {
    unique: true,
    partialFilterExpression: { isCanonical: true, deletedAt: null },
    name: CANONICAL_CONVERSATION_INDEX_NAME,
  },
);
