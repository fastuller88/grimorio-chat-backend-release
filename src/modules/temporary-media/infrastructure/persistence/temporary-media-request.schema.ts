import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';

import type { TemporaryMediaKind } from '../../application/temporary-media.ports';

@Schema({ collection: 'temporary_media_requests', versionKey: false })
export class TemporaryMediaRequestDocument {
  @Prop({ type: String, required: true })
  ownerId!: string;

  @Prop({ type: String, required: true })
  kind!: TemporaryMediaKind;

  @Prop({ type: String, required: true })
  clientRequestId!: string;

  @Prop({ type: String, required: true })
  inputHash!: string;

  @Prop({ type: String, required: true, enum: ['processing', 'completed'] })
  status!: 'processing' | 'completed';

  @Prop({ type: String, default: null })
  text!: string | null;

  @Prop({ type: Date, required: true })
  createdAt!: Date;

  @Prop({ type: Date, required: true })
  expiresAt!: Date;
}

export type TemporaryMediaRequestHydratedDocument = HydratedDocument<TemporaryMediaRequestDocument>;
export const TemporaryMediaRequestSchema = SchemaFactory.createForClass(
  TemporaryMediaRequestDocument,
);
export const TEMPORARY_MEDIA_IDEMPOTENCY_INDEX_NAME = 'temporary_media_owner_kind_client_request';
export const TEMPORARY_MEDIA_EXPIRY_INDEX_NAME = 'temporary_media_result_expiry';
TemporaryMediaRequestSchema.index(
  { ownerId: 1, kind: 1, clientRequestId: 1 },
  { unique: true, name: TEMPORARY_MEDIA_IDEMPOTENCY_INDEX_NAME },
);
TemporaryMediaRequestSchema.index(
  { expiresAt: 1 },
  { expireAfterSeconds: 0, name: TEMPORARY_MEDIA_EXPIRY_INDEX_NAME },
);
