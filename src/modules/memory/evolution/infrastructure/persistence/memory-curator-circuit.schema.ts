import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';

@Schema({ collection: 'memory_curator_circuits', versionKey: false })
export class MemoryCuratorCircuitDocument {
  @Prop({ type: String, required: true }) _id!: string;
  @Prop({ type: String, required: true }) scopeHash!: string;
  @Prop({ type: String, required: true }) ownerId!: string;
  @Prop({ type: String, required: true }) grimorioId!: string;
  @Prop({ type: String, required: true, enum: ['closed', 'open', 'half_open'] }) state!:
    'closed' | 'open' | 'half_open';
  @Prop({ type: Number, required: true }) failureCount!: number;
  @Prop({ type: Date }) windowStartedAt?: Date;
  @Prop({ type: Date }) openedAt?: Date;
  @Prop({ type: Number, required: true }) activeProbes!: number;
  @Prop({ type: Number, required: true }) revision!: number;
}
export const MemoryCuratorCircuitSchema = SchemaFactory.createForClass(
  MemoryCuratorCircuitDocument,
);
MemoryCuratorCircuitSchema.index({ ownerId: 1, grimorioId: 1 });

@Schema({ collection: 'memory_curator_circuit_permits', versionKey: false })
export class MemoryCuratorCircuitPermitDocument {
  @Prop({ type: String, required: true }) _id!: string;
  @Prop({ type: String, required: true }) circuitId!: string;
  @Prop({ type: String, required: true, enum: ['closed', 'half_open'] }) state!:
    'closed' | 'half_open';
}
export const MemoryCuratorCircuitPermitSchema = SchemaFactory.createForClass(
  MemoryCuratorCircuitPermitDocument,
);
