import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';

@Schema({ collection: 'knowledge_documents', versionKey: false })
export class KnowledgeDocumentRecord {
  @Prop({ type: String, required: true }) _id!: string;
  @Prop({ type: String, required: true }) clientDocumentId!: string;
  @Prop({ type: String, required: true }) slug!: string;
  @Prop({ type: String, required: true }) createdBy!: string;
  @Prop({ type: Date, required: true }) createdAt!: Date;
}
export const KnowledgeDocumentSchema = SchemaFactory.createForClass(KnowledgeDocumentRecord);
KnowledgeDocumentSchema.index({ clientDocumentId: 1 }, { unique: true });
KnowledgeDocumentSchema.index({ slug: 1 }, { unique: true });

@Schema({ _id: false, versionKey: false })
export class KnowledgeChunkRecord {
  @Prop({ type: String, required: true }) id!: string;
  @Prop({ type: [String], required: true }) headingPath!: string[];
  @Prop({ type: Number, required: true }) ordinal!: number;
  @Prop({ type: String, required: true }) content!: string;
  @Prop({ type: String, required: true }) checksum!: string;
  @Prop({ type: Number, required: true }) estimatedTokens!: number;
}
const KnowledgeChunkSchema = SchemaFactory.createForClass(KnowledgeChunkRecord);

@Schema({ collection: 'knowledge_document_versions', versionKey: false })
export class KnowledgeDocumentVersionRecord {
  @Prop({ type: String, required: true }) _id!: string;
  @Prop({ type: String, required: true }) clientVersionId!: string;
  @Prop({ type: String, required: true }) documentId!: string;
  @Prop({ type: Number, required: true }) version!: number;
  @Prop({ type: String, required: true }) title!: string;
  @Prop({ type: String, required: true }) normalizedText!: string;
  @Prop({ type: String, required: true }) sourceChecksum!: string;
  @Prop({ type: [String], required: true }) tags!: string[];
  @Prop({ type: [String], required: true }) aliases!: string[];
  @Prop({ type: [KnowledgeChunkSchema], required: true }) chunks!: KnowledgeChunkRecord[];
  @Prop({ type: String, required: true }) createdBy!: string;
  @Prop({ type: Date, required: true }) createdAt!: Date;
}
export const KnowledgeDocumentVersionSchema = SchemaFactory.createForClass(
  KnowledgeDocumentVersionRecord,
);
KnowledgeDocumentVersionSchema.index({ clientVersionId: 1 }, { unique: true });
KnowledgeDocumentVersionSchema.index({ documentId: 1, version: 1 }, { unique: true });

@Schema({ collection: 'grimorio_releases', versionKey: false })
export class GrimorioReleaseRecord {
  @Prop({ type: String, required: true }) _id!: string;
  @Prop({ type: String, required: true }) clientReleaseId!: string;
  @Prop({ type: [String], required: true }) versionIds!: string[];
  @Prop({ type: String, required: true, enum: ['draft', 'published', 'superseded'] })
  status!: 'draft' | 'published' | 'superseded';
  @Prop({ type: String, required: true }) createdBy!: string;
  @Prop({ type: Date, required: true }) createdAt!: Date;
  @Prop({ type: Date, default: null }) publishedAt!: Date | null;
}
export const GrimorioReleaseSchema = SchemaFactory.createForClass(GrimorioReleaseRecord);
GrimorioReleaseSchema.index({ clientReleaseId: 1 }, { unique: true });

@Schema({ collection: 'grimorio_state', versionKey: false })
export class GrimorioStateRecord {
  @Prop({ type: String, required: true }) _id!: string;
  @Prop({ type: String, required: true }) releaseId!: string;
  @Prop({ type: Number, required: true }) revision!: number;
  @Prop({ type: Date, required: true }) activatedAt!: Date;
}
export const GrimorioStateSchema = SchemaFactory.createForClass(GrimorioStateRecord);
