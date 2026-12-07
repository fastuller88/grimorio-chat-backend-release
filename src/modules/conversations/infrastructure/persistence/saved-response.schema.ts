import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';

@Schema({ collection: 'saved_responses', versionKey: false })
export class SavedResponseDocument {
  @Prop({ type: String, required: true })
  ownerId!: string;

  @Prop({ type: String, required: true })
  conversationId!: string;

  @Prop({ type: String, required: true })
  responseId!: string;

  @Prop({ type: Date, required: true })
  savedAt!: Date;
}

export const SavedResponseSchema = SchemaFactory.createForClass(SavedResponseDocument);
export const SAVED_RESPONSE_UNIQUENESS_INDEX_NAME = 'one_saved_reference_per_owner_response';
export const SAVED_RESPONSE_PAGINATION_INDEX_NAME = 'saved_responses_owner_pagination';
SavedResponseSchema.index(
  { ownerId: 1, responseId: 1 },
  { unique: true, name: SAVED_RESPONSE_UNIQUENESS_INDEX_NAME },
);
SavedResponseSchema.index(
  { ownerId: 1, savedAt: -1, responseId: -1 },
  { name: SAVED_RESPONSE_PAGINATION_INDEX_NAME },
);
