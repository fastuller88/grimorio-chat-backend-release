import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';

@Schema({ collection: 'conversation_image_attachments', versionKey: false })
export class ImageAttachmentDocument {
  @Prop({ type: String, required: true }) _id!: string;
  @Prop({ type: String, required: true }) ownerId!: string;
  @Prop({ type: String, required: true }) conversationId!: string;
  @Prop({ type: String, required: true }) clientAttachmentId!: string;
  @Prop({ type: String, required: true, enum: ['image/jpeg', 'image/png', 'image/webp'] })
  mediaType!: 'image/jpeg' | 'image/png' | 'image/webp';
  @Prop({ type: Number, required: true }) byteLength!: number;
  @Prop({ type: String, required: true }) sha256!: string;
  @Prop({ type: Buffer, required: true, select: false }) bytes?: Buffer;
  @Prop({ type: Date, required: true }) createdAt!: Date;
}

export type ImageAttachmentHydratedDocument = HydratedDocument<ImageAttachmentDocument>;
export const ImageAttachmentSchema = SchemaFactory.createForClass(ImageAttachmentDocument);
export const IMAGE_ATTACHMENT_IDEMPOTENCY_INDEX_NAME = 'image_attachment_owner_client_request';
export const IMAGE_ATTACHMENT_CONVERSATION_INDEX_NAME = 'image_attachment_owned_conversation';
ImageAttachmentSchema.index(
  { ownerId: 1, clientAttachmentId: 1 },
  { unique: true, name: IMAGE_ATTACHMENT_IDEMPOTENCY_INDEX_NAME },
);
ImageAttachmentSchema.index(
  { ownerId: 1, conversationId: 1, createdAt: 1 },
  { name: IMAGE_ATTACHMENT_CONVERSATION_INDEX_NAME },
);
