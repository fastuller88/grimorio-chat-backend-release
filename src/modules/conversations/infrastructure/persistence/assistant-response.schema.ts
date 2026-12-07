import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';

import type {
  AssistantResponseFailureDiagnosticCode,
  AssistantResponseContextProvenance,
  AssistantResponsePendingContextEventFailureCode,
  AssistantResponsePendingContextEventType,
  AssistantResponseStatus,
  AssistantResponseKnowledgeProvenance,
  AssistantResponseUsage,
} from '../../domain/assistant-response';

@Schema({ _id: false, versionKey: false })
export class AssistantResponseContextPolicyDocument {
  @Prop({ type: String, required: true })
  id!:
    'minimal-conversation-policy' | 'semilla-sabio-canonical-base-v1' | 'semilla-sabio-organism-v1';
  @Prop({ type: String, required: true })
  version!: string;
  @Prop({ type: String, required: true })
  contentHash!: string;
}
const AssistantResponseContextPolicySchema = SchemaFactory.createForClass(
  AssistantResponseContextPolicyDocument,
);

@Schema({ _id: false, versionKey: false })
export class AssistantResponseContextSelectorDocument {
  @Prop({ type: Boolean, required: true })
  called!: boolean;
  @Prop({ type: String, required: true })
  model!: string;
  @Prop({ type: Boolean, required: true })
  fallback!: boolean;
}
const AssistantResponseContextSelectorSchema = SchemaFactory.createForClass(
  AssistantResponseContextSelectorDocument,
);

@Schema({ _id: false, versionKey: false })
export class AssistantResponseContinuityPortraitProvenanceDocument {
  @Prop({
    type: [String],
    required: true,
    validate: {
      validator: (fingerprints: readonly string[]) =>
        fingerprints.length >= 1 &&
        fingerprints.length <= 6 &&
        fingerprints.every((fingerprint) => /^[a-f0-9]{64}$/u.test(fingerprint)),
      message: 'Continuity portrait source fingerprints are invalid',
    },
  })
  sourceFingerprints!: readonly string[];
}
const AssistantResponseContinuityPortraitProvenanceSchema = SchemaFactory.createForClass(
  AssistantResponseContinuityPortraitProvenanceDocument,
);

@Schema({ _id: false, versionKey: false })
export class AssistantResponseContextSourceTurnDocument {
  @Prop({ type: String, required: true })
  turnId!: string;
  @Prop({ type: String, required: true })
  purpose!: string;
}
const AssistantResponseContextSourceTurnSchema = SchemaFactory.createForClass(
  AssistantResponseContextSourceTurnDocument,
);

@Schema({ _id: false, versionKey: false })
export class AssistantResponseContextMemoryDocument {
  @Prop({ type: String, required: true })
  memoryId!: string;
  @Prop({ type: Number, required: true, min: 1 })
  version!: number;
}
const AssistantResponseContextMemorySchema = SchemaFactory.createForClass(
  AssistantResponseContextMemoryDocument,
);

@Schema({ _id: false, versionKey: false })
export class AssistantResponseContextDocumentDocument {
  @Prop({ type: String, required: true })
  releaseId!: string;
  @Prop({ type: String, required: true })
  documentVersionId!: string;
  @Prop({ type: String, required: true })
  chunkId!: string;
  @Prop({ type: String, required: true })
  contentHash!: string;
}
const AssistantResponseContextDocumentSchema = SchemaFactory.createForClass(
  AssistantResponseContextDocumentDocument,
);

@Schema({ _id: false, versionKey: false })
export class AssistantResponseContextEventProvenanceDocument {
  @Prop({ type: String, required: true })
  eventId!: string;
  @Prop({ type: String, required: true })
  type!: string;
}
const AssistantResponseContextEventProvenanceSchema = SchemaFactory.createForClass(
  AssistantResponseContextEventProvenanceDocument,
);

@Schema({ _id: false, versionKey: false })
export class AssistantResponseGenerationGateDocument {
  @Prop({ type: String, required: true, enum: ['open', 'blocked'] })
  status!: 'open' | 'blocked';
  @Prop({ type: [String], required: true })
  reasons!: string[];
}
const AssistantResponseGenerationGateSchema = SchemaFactory.createForClass(
  AssistantResponseGenerationGateDocument,
);

@Schema({ _id: false, versionKey: false })
export class AssistantResponseContextProvenanceDocument implements AssistantResponseContextProvenance {
  @Prop({
    type: String,
    required: true,
    enum: ['sabio-ostar-context-v1', 'sabio-canonical-library-v1', 'sabio-organism-v1'],
  })
  candidateId!: 'sabio-ostar-context-v1' | 'sabio-canonical-library-v1' | 'sabio-organism-v1';
  @Prop({ type: AssistantResponseContextPolicySchema, required: true })
  policy!: AssistantResponseContextPolicyDocument;
  @Prop({ type: Date, required: true })
  asOf!: Date;
  @Prop({
    type: String,
    required: true,
    enum: [
      'self-contained',
      'ordinary-remote-selection',
      'repair',
      'memory-transition',
      'shared-world-invitation',
      'explicit-document',
      'external-research',
    ],
  })
  route!: AssistantResponseContextProvenance['route'];
  @Prop({ type: String, required: true })
  planHash!: string;
  @Prop({ type: AssistantResponseContextSelectorSchema, required: true })
  selector!: AssistantResponseContextSelectorDocument;
  @Prop({ type: AssistantResponseContinuityPortraitProvenanceSchema, required: false })
  continuityPortrait?: AssistantResponseContinuityPortraitProvenanceDocument;
  @Prop({ type: [AssistantResponseContextSourceTurnSchema], required: true })
  sourceTurns!: AssistantResponseContextSourceTurnDocument[];
  @Prop({ type: [AssistantResponseContextMemorySchema], required: true })
  memories!: AssistantResponseContextMemoryDocument[];
  @Prop({ type: [AssistantResponseContextDocumentSchema], required: true })
  documents!: AssistantResponseContextDocumentDocument[];
  @Prop({ type: [AssistantResponseContextEventProvenanceSchema], required: true })
  pendingEvents!: AssistantResponseContextEventProvenanceDocument[];
  @Prop({ type: AssistantResponseGenerationGateSchema, required: true })
  generationGate!: AssistantResponseGenerationGateDocument;
}
const AssistantResponseContextProvenanceSchema = SchemaFactory.createForClass(
  AssistantResponseContextProvenanceDocument,
);

@Schema({ _id: false, versionKey: false })
export class AssistantResponsePendingContextEventDocument {
  @Prop({ type: String, required: true })
  eventId!: string;

  @Prop({
    type: String,
    required: true,
    enum: [
      'memory_candidate_created',
      'memory_confirmed_created',
      'symbol_confirmed',
      'symbol_corrected',
      'symbol_deleted',
    ],
  })
  type!: AssistantResponsePendingContextEventType;

  @Prop({ type: String, required: true })
  targetMemoryId!: string;

  @Prop({ type: Object, required: true })
  payload!: Record<string, string | number | boolean | null>;

  @Prop({ type: String, required: true, enum: ['pending', 'applied', 'failed'] })
  status!: 'pending' | 'applied' | 'failed';

  @Prop({ type: Number, required: true, min: 0 })
  attempts!: number;

  @Prop({ type: Date, default: null })
  appliedAt!: Date | null;

  @Prop({
    type: String,
    enum: [
      'invalid_payload',
      'target_not_found',
      'version_conflict',
      'idempotency_conflict',
      'source_not_found',
    ],
    default: null,
  })
  failureCode!: AssistantResponsePendingContextEventFailureCode | null;
}
const AssistantResponsePendingContextEventSchema = SchemaFactory.createForClass(
  AssistantResponsePendingContextEventDocument,
);

@Schema({ _id: false, versionKey: false })
export class AssistantResponseUsageDocument implements AssistantResponseUsage {
  @Prop({ type: String, required: true })
  model!: string;

  @Prop({ type: Number, min: 0 })
  inputTokenCount?: number;

  @Prop({ type: Number, min: 0 })
  outputTokenCount?: number;

  @Prop({ type: Number, min: 0 })
  totalTokenCount?: number;
}

const AssistantResponseUsageSchema = SchemaFactory.createForClass(AssistantResponseUsageDocument);

@Schema({ _id: false, versionKey: false })
export class AssistantResponseKnowledgeChunkDocument {
  @Prop({ type: String, required: true }) documentVersionId!: string;
  @Prop({ type: String, required: true }) chunkId!: string;
}
const AssistantResponseKnowledgeChunkSchema = SchemaFactory.createForClass(
  AssistantResponseKnowledgeChunkDocument,
);

@Schema({ _id: false, versionKey: false })
export class AssistantResponseKnowledgeProvenanceDocument implements AssistantResponseKnowledgeProvenance {
  @Prop({ type: String, required: true }) releaseId!: string;
  @Prop({ type: [AssistantResponseKnowledgeChunkSchema], required: true })
  chunks!: AssistantResponseKnowledgeChunkDocument[];
}
const AssistantResponseKnowledgeProvenanceSchema = SchemaFactory.createForClass(
  AssistantResponseKnowledgeProvenanceDocument,
);

@Schema({ _id: false, versionKey: false })
export class AssistantResponseInferenceSelectionDocument {
  @Prop({ type: String, required: true, enum: ['deterministic', 'openai'] })
  mode!: 'deterministic' | 'openai';

  @Prop({ type: String, required: true })
  model!: string;

  @Prop({
    type: String,
    enum: ['local-deterministic-v1', 'ostar-v1', 'canonical-library-v1', 'organism-v1'],
    default: null,
  })
  runtimeId?: 'local-deterministic-v1' | 'ostar-v1' | 'canonical-library-v1' | 'organism-v1' | null;

  @Prop({
    type: String,
    enum: [
      'conversation-context-v1',
      'context-convivencia-policy',
      'sabio-ostar-context-v1',
      'sabio-canonical-library-v1',
      'sabio-organism-v1',
    ],
    default: null,
  })
  contextPolicy?:
    | 'conversation-context-v1'
    | 'context-convivencia-policy'
    | 'sabio-ostar-context-v1'
    | 'sabio-canonical-library-v1'
    | 'sabio-organism-v1'
    | null;
}
const AssistantResponseInferenceSelectionSchema = SchemaFactory.createForClass(
  AssistantResponseInferenceSelectionDocument,
);

@Schema({ collection: 'assistant_responses', versionKey: false })
export class AssistantResponseDocument {
  @Prop({ type: String, required: true })
  _id!: string;

  @Prop({ type: String, required: true })
  ownerId!: string;

  @Prop({ type: String, required: true })
  conversationId!: string;

  @Prop({ type: String, required: true })
  clientResponseId!: string;

  @Prop({ type: String, required: true })
  sourceMessageId!: string;

  @Prop({ type: Boolean, required: true, default: false })
  holdsActiveLease!: boolean;

  @Prop({
    type: String,
    required: true,
    enum: ['pending', 'in_progress', 'completed', 'failed', 'cancelled'],
  })
  status!: AssistantResponseStatus;

  @Prop({ type: String, default: '' })
  content!: string;

  @Prop({ type: Number, required: true, default: 0, min: 0 })
  sequence!: number;

  @Prop({ type: String, enum: ['generation_failed'], default: null })
  failureCode!: 'generation_failed' | null;

  @Prop({
    type: String,
    enum: [
      'authentication_failed',
      'quota_exhausted',
      'rate_limited',
      'request_rejected',
      'content_filtered',
      'output_limit_reached',
      'timed_out',
      'unavailable',
      'provider_failed',
      'provider_incomplete',
      'provider_error',
      'provider_stream_ended',
      'provider_sdk_error',
      'adapter_protocol_error',
      'unexpected_provider_response',
      'internal_generation_error',
    ],
    default: null,
  })
  failureDiagnosticCode!: AssistantResponseFailureDiagnosticCode | null;

  @Prop({ type: AssistantResponseUsageSchema, default: null })
  usage!: AssistantResponseUsageDocument | null;

  @Prop({ type: AssistantResponseKnowledgeProvenanceSchema, default: null })
  knowledgeProvenance!: AssistantResponseKnowledgeProvenanceDocument | null;

  @Prop({ type: AssistantResponseContextProvenanceSchema, default: null })
  contextProvenance!: AssistantResponseContextProvenanceDocument | null;

  @Prop({ type: [AssistantResponsePendingContextEventSchema], required: true, default: [] })
  pendingContextEvents!: AssistantResponsePendingContextEventDocument[];

  @Prop({ type: AssistantResponseInferenceSelectionSchema, default: null })
  inferenceSelection!: AssistantResponseInferenceSelectionDocument | null;

  @Prop({ type: Date, required: true })
  createdAt!: Date;

  @Prop({ type: Date, default: null })
  startedAt!: Date | null;

  @Prop({ type: Date, default: null })
  finishedAt!: Date | null;
}

export type AssistantResponseHydratedDocument = HydratedDocument<AssistantResponseDocument>;
export const AssistantResponseSchema = SchemaFactory.createForClass(AssistantResponseDocument);
export const ACTIVE_RESPONSE_INDEX_NAME = 'one_active_response_per_conversation';
AssistantResponseSchema.index({ ownerId: 1, clientResponseId: 1 }, { unique: true });
AssistantResponseSchema.index({ ownerId: 1, conversationId: 1, _id: 1 });
AssistantResponseSchema.index(
  { ownerId: 1, conversationId: 1 },
  {
    unique: true,
    partialFilterExpression: { holdsActiveLease: true },
    name: ACTIVE_RESPONSE_INDEX_NAME,
  },
);
