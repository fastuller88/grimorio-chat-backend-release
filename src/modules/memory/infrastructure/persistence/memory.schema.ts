import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';

import type { MemoryKind, MemoryOrigin, MemorySourceRole, MemoryStatus } from '../../domain/memory';

@Schema({ _id: false, versionKey: false })
export class MemorySourceDocument {
  @Prop({ type: String, required: true })
  conversationId!: string;

  @Prop({ type: String, required: true })
  messageId!: string;

  @Prop({
    type: String,
    required: true,
    enum: [
      'origin',
      'shared_elaboration',
      'meaning_assignment',
      'explicit_confirmation',
      'correction',
    ],
  })
  role!: MemorySourceRole;
}

const MemorySourceSchema = SchemaFactory.createForClass(MemorySourceDocument);

@Schema({ collection: 'memories', versionKey: false })
export class MemoryDocument {
  @Prop({ type: String, required: true })
  _id!: string;

  @Prop({ type: String, required: true })
  ownerId!: string;

  @Prop({ type: String, required: true })
  clientMemoryId!: string;

  @Prop({ type: String })
  content?: string;

  @Prop({ type: String, enum: ['user_statement', 'model_inference'] })
  origin?: MemoryOrigin;

  @Prop({ type: String, enum: ['proposed', 'confirmed'] })
  status?: MemoryStatus;

  @Prop({ type: String })
  sourceConversationId?: string;

  @Prop({ type: String })
  sourceMessageId?: string;

  @Prop({
    type: String,
    enum: ['general', 'fact', 'preference', 'episode', 'symbol', 'relational_pact', 'shared_world'],
  })
  kind?: MemoryKind;

  @Prop({ type: Number, min: 0, max: 1 })
  confidence?: number;

  @Prop({ type: [MemorySourceSchema] })
  sources?: MemorySourceDocument[];

  @Prop({ type: Number, required: true, min: 1 })
  revision!: number;

  @Prop({ type: Date, required: true })
  createdAt!: Date;

  @Prop({ type: Date, required: true })
  updatedAt!: Date;

  @Prop({ type: Date, default: null })
  deletedAt!: Date | null;
}

export type MemoryHydratedDocument = HydratedDocument<MemoryDocument>;
export const MemorySchema = SchemaFactory.createForClass(MemoryDocument);
MemorySchema.index({ ownerId: 1, clientMemoryId: 1 }, { unique: true });
MemorySchema.index({ ownerId: 1, deletedAt: 1, createdAt: 1, _id: 1 });
MemorySchema.index({ ownerId: 1, status: 1, deletedAt: 1, updatedAt: -1, _id: 1 });
