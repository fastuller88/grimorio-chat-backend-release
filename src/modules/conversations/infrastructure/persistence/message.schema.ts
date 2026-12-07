import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';

@Schema({ collection: 'messages', versionKey: false })
export class MessageDocument {
  @Prop({ type: String, required: true })
  _id!: string;

  @Prop({ type: String, required: true })
  ownerId!: string;

  @Prop({ type: String, required: true })
  conversationId!: string;

  @Prop({ type: String, required: true })
  clientMessageId!: string;

  @Prop({ type: String, required: true, enum: ['user'] })
  role!: 'user';

  @Prop({
    type: String,
    default: '',
    validate: {
      validator(this: MessageDocument, content: string): boolean {
        return content.length > 0 || this.imageAttachment !== undefined;
      },
      message: 'A user message requires text or an image attachment',
    },
  })
  content!: string;

  @Prop({
    type: {
      id: { type: String, required: true },
      mediaType: { type: String, required: true, enum: ['image/jpeg', 'image/png', 'image/webp'] },
      byteLength: { type: Number, required: true },
    },
    required: false,
    _id: false,
  })
  imageAttachment?: {
    id: string;
    mediaType: 'image/jpeg' | 'image/png' | 'image/webp';
    byteLength: number;
  };

  @Prop({ type: Date, required: true })
  createdAt!: Date;
}

export type MessageHydratedDocument = HydratedDocument<MessageDocument>;
export const MessageSchema = SchemaFactory.createForClass(MessageDocument);
MessageSchema.index({ ownerId: 1, clientMessageId: 1 }, { unique: true });
MessageSchema.index({ ownerId: 1, conversationId: 1, createdAt: 1, _id: 1 });
