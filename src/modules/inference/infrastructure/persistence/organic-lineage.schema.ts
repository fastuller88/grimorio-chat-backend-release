import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';

@Schema({ collection: 'organic_lineage_dispositions', versionKey: false })
export class OrganicLineageDispositionDocument {
  @Prop({ type: String, required: true })
  ownerId!: string;

  @Prop({ type: String, required: true })
  relationshipId!: string;

  @Prop({ type: String, required: true })
  key!: string;

  @Prop({ type: Number, required: true, min: 1 })
  version!: number;

  @Prop({ type: String, required: true, enum: ['emerging', 'mature', 'fading', 'suspended'] })
  state!: 'emerging' | 'mature' | 'fading' | 'suspended';

  @Prop({ type: String, required: true, maxlength: 1_000 })
  orientation!: string;

  @Prop({ type: [String], required: true })
  contexts!: string[];

  @Prop({ type: [String], required: true })
  reinforcementSignalIds!: string[];

  @Prop({ type: [String], required: true })
  reinforcementEpisodeIds!: string[];

  @Prop({ type: [String], required: true })
  weakeningSignalIds!: string[];

  @Prop({ type: [String], required: true })
  contradictionSignalIds!: string[];

  @Prop({ type: Date, required: true })
  lastEvolvedAt!: Date;
}

export type OrganicLineageDispositionHydratedDocument =
  HydratedDocument<OrganicLineageDispositionDocument>;
export const OrganicLineageDispositionSchema = SchemaFactory.createForClass(
  OrganicLineageDispositionDocument,
);
OrganicLineageDispositionSchema.index({ ownerId: 1, relationshipId: 1, key: 1 }, { unique: true });
OrganicLineageDispositionSchema.index({ ownerId: 1, relationshipId: 1, lastEvolvedAt: -1 });

@Schema({ collection: 'organic_lineage_observations', versionKey: false })
export class OrganicLineageObservationDocument {
  @Prop({ type: String, required: true })
  ownerId!: string;

  @Prop({ type: String, required: true })
  relationshipId!: string;

  @Prop({ type: String, required: true })
  responseId!: string;

  @Prop({
    type: String,
    required: true,
    enum: ['reinforcement', 'contradiction', 'refinement', 'weakening', 'no_signal'],
  })
  outcome!: 'reinforcement' | 'contradiction' | 'refinement' | 'weakening' | 'no_signal';

  @Prop({ type: Date, required: true })
  observedAt!: Date;
}

export const OrganicLineageObservationSchema = SchemaFactory.createForClass(
  OrganicLineageObservationDocument,
);
OrganicLineageObservationSchema.index(
  { ownerId: 1, relationshipId: 1, responseId: 1 },
  { unique: true },
);
OrganicLineageObservationSchema.index({ ownerId: 1, relationshipId: 1, observedAt: -1 });
