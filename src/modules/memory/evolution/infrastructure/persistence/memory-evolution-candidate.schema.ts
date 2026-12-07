import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';
import type {
  EvolutionMemoryKind,
  LivingMemoryCandidateMetadata,
} from '../../domain/memory-evolution';

@Schema({ collection: 'memory_evolution_candidates', versionKey: false })
export class MemoryEvolutionCandidateDocument {
  @Prop({ type: String, required: true }) _id!: string;
  @Prop({ type: String, required: true }) ownerId!: string;
  @Prop({ type: String, required: true }) grimorioId!: string;
  @Prop({ type: String, required: true }) idempotencyKey!: string;
  @Prop({ type: String, required: true }) sourceMessageId!: string;
  @Prop({ type: String, required: true }) promptVersion!: string;
  @Prop({
    type: String,
    required: true,
    enum: [
      'personal_fact',
      'preference',
      'conversation_convention',
      'project_state',
      'episode',
      'symbol',
    ],
  })
  kind!: EvolutionMemoryKind;
  @Prop({
    type: String,
    required: true,
    enum: ['candidate', 'active', 'superseded', 'stale', 'deleted'],
  })
  status!: 'candidate' | 'active' | 'superseded' | 'stale' | 'deleted';
  @Prop({ type: String }) claim?: string;
  @Prop({ type: String }) subject?: string;
  @Prop({ type: Array, required: true }) evidence!: unknown[];
  @Prop({ type: String, required: true }) explicitness!:
    'explicit_request' | 'explicit_statement' | 'repeated';
  @Prop({ type: String, required: true }) temporalScope!: 'bounded' | 'durable';
  @Prop({ type: String, required: true }) sensitivity!: 'normal' | 'sensitive' | 'highly_sensitive';
  @Prop({ type: Date, required: true }) validFrom!: Date;
  @Prop({ type: Date }) expiresAt?: Date;
  @Prop({ type: String }) supersedesMemoryId?: string;
  @Prop({ type: String }) supersededByMemoryId?: string;
  @Prop({ type: Number, required: true, min: 1 }) revision!: number;
  @Prop({ type: Date, required: true }) createdAt!: Date;
  @Prop({ type: Date, required: true }) updatedAt!: Date;
  @Prop({ type: Object }) livingMemory?: LivingMemoryCandidateMetadata;
  @Prop({ type: Date, default: null }) deletedAt!: Date | null;
}
export type MemoryEvolutionCandidateHydratedDocument =
  HydratedDocument<MemoryEvolutionCandidateDocument>;
export const MemoryEvolutionCandidateSchema = SchemaFactory.createForClass(
  MemoryEvolutionCandidateDocument,
);
MemoryEvolutionCandidateSchema.index(
  { ownerId: 1, grimorioId: 1, idempotencyKey: 1 },
  { unique: true },
);
MemoryEvolutionCandidateSchema.index({
  ownerId: 1,
  grimorioId: 1,
  status: 1,
  deletedAt: 1,
  expiresAt: 1,
  updatedAt: -1,
  _id: 1,
});
