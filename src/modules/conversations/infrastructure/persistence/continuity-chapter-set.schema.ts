import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';

import {
  CONTINUITY_CHAPTER_CONTENT_MAX_CHARACTERS,
  CONTINUITY_CHAPTER_RETENTION_LIMIT,
} from '../../application/continuity-chapter-store.port';

@Schema({ _id: false, versionKey: false })
export class ContinuityChapterSourceDocument {
  @Prop({ type: String, required: true })
  conversationId!: string;

  @Prop({ type: String, required: true })
  firstTurnId!: string;

  @Prop({ type: String, required: true })
  lastTurnId!: string;

  @Prop({ type: Number, required: true, min: 2, max: 12 })
  turnCount!: number;

  @Prop({ type: Date, required: true })
  from!: Date;

  @Prop({ type: Date, required: true })
  through!: Date;

  @Prop({ type: String, required: true, match: /^[a-f0-9]{64}$/u })
  fingerprint!: string;
}

const ContinuityChapterSourceSchema = SchemaFactory.createForClass(ContinuityChapterSourceDocument);

@Schema({ _id: false, versionKey: false })
export class ContinuityChapterGenerationDocument {
  @Prop({ type: String, required: true })
  model!: string;

  @Prop({ type: String, required: true })
  instructionId!: string;

  @Prop({ type: String, required: true })
  instructionVersion!: string;

  @Prop({ type: String, required: true, match: /^[a-f0-9]{64}$/u })
  instructionHash!: string;
}

const ContinuityChapterGenerationSchema = SchemaFactory.createForClass(
  ContinuityChapterGenerationDocument,
);

@Schema({ _id: false, versionKey: false })
export class ContinuityChapterDocument {
  @Prop({ type: String, required: true, maxlength: CONTINUITY_CHAPTER_CONTENT_MAX_CHARACTERS })
  content!: string;

  @Prop({ type: ContinuityChapterSourceSchema, required: true })
  source!: ContinuityChapterSourceDocument;

  @Prop({ type: ContinuityChapterGenerationSchema, required: true })
  generation!: ContinuityChapterGenerationDocument;

  @Prop({ type: Date, required: true })
  generatedAt!: Date;
}

const ContinuityChapterSchema = SchemaFactory.createForClass(ContinuityChapterDocument);

@Schema({ collection: 'continuity_chapter_sets', versionKey: false })
export class ContinuityChapterSetDocument {
  @Prop({ type: String, required: true })
  ownerId!: string;

  @Prop({ type: String, required: true })
  grimorioId!: string;

  @Prop({
    type: [ContinuityChapterSchema],
    required: true,
    validate: {
      validator: (chapters: readonly ContinuityChapterDocument[]) =>
        chapters.length <= CONTINUITY_CHAPTER_RETENTION_LIMIT,
      message: 'Continuity chapter retention limit exceeded',
    },
  })
  chapters!: ContinuityChapterDocument[];
}

export type ContinuityChapterSetHydratedDocument = HydratedDocument<ContinuityChapterSetDocument>;
export const ContinuityChapterSetSchema = SchemaFactory.createForClass(
  ContinuityChapterSetDocument,
);
ContinuityChapterSetSchema.index({ ownerId: 1, grimorioId: 1 }, { unique: true });
ContinuityChapterSetSchema.index({
  ownerId: 1,
  'chapters.source.conversationId': 1,
});
