import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';

import {
  USER_MESSAGE_CREATED_EVENT_TYPE,
  type UserMessageOutboxStatus,
} from '../../domain/user-message-outbox-event';

@Schema({ collection: 'user_message_outbox', versionKey: false })
export class UserMessageOutboxDocument {
  @Prop({ type: String, required: true })
  _id!: string;

  @Prop({ type: String, required: true, enum: [USER_MESSAGE_CREATED_EVENT_TYPE] })
  eventType!: typeof USER_MESSAGE_CREATED_EVENT_TYPE;

  @Prop({ type: Number, required: true, enum: [1] })
  schemaVersion!: 1;

  @Prop({ type: String, required: true })
  messageId!: string;

  @Prop({ type: String, required: true })
  conversationId!: string;

  @Prop({ type: String, required: true })
  ownerId!: string;

  @Prop({
    type: String,
    required: true,
    enum: ['pending', 'processing', 'completed', 'dead_letter'],
  })
  status!: UserMessageOutboxStatus;

  @Prop({ type: Number, required: true, min: 0 })
  attemptCount!: number;

  @Prop({ type: Date, required: true })
  availableAt!: Date;

  @Prop({ type: Date, required: true })
  createdAt!: Date;

  @Prop({ type: Date, required: true })
  updatedAt!: Date;

  @Prop({ type: Number, required: true, min: 0 })
  revision!: number;

  @Prop({ type: String })
  leaseOwner?: string;

  @Prop({ type: Date })
  leaseExpiresAt?: Date;

  @Prop({ type: String })
  errorCode?: string;

  @Prop({ type: Date })
  completedAt?: Date;

  @Prop({ type: Date })
  purgeAt?: Date;
}

export type UserMessageOutboxHydratedDocument = HydratedDocument<UserMessageOutboxDocument>;
export const UserMessageOutboxSchema = SchemaFactory.createForClass(UserMessageOutboxDocument);
UserMessageOutboxSchema.index({ eventType: 1, messageId: 1 }, { unique: true });
UserMessageOutboxSchema.index({ status: 1, availableAt: 1, createdAt: 1, _id: 1 });
UserMessageOutboxSchema.index({ status: 1, leaseExpiresAt: 1 });
UserMessageOutboxSchema.index({ purgeAt: 1 }, { expireAfterSeconds: 0 });
