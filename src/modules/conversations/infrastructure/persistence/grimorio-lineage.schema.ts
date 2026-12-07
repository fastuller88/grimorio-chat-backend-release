import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';

@Schema({ collection: 'grimorio_lineages', versionKey: false })
export class GrimorioLineageDocument {
  @Prop({ type: String, required: true }) _id!: string;
  @Prop({ type: String, required: true }) ownerId!: string;
  @Prop({ type: String, required: true, enum: ['active', 'archived'] })
  status!: 'active' | 'archived';
  @Prop({ type: Boolean, required: true }) isDefault!: boolean;
  @Prop({ type: Date, required: true }) createdAt!: Date;
  @Prop({ type: Date, required: true }) updatedAt!: Date;
}
export type GrimorioLineageHydratedDocument = HydratedDocument<GrimorioLineageDocument>;
export const GrimorioLineageSchema = SchemaFactory.createForClass(GrimorioLineageDocument);
GrimorioLineageSchema.index(
  { ownerId: 1, isDefault: 1, status: 1 },
  {
    unique: true,
    partialFilterExpression: { isDefault: true, status: 'active' },
  },
);
GrimorioLineageSchema.index({ ownerId: 1, _id: 1 });
