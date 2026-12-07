export type AssistantResponseStatus =
  'pending' | 'in_progress' | 'completed' | 'failed' | 'cancelled';

export type AssistantResponseFailureDiagnosticCode =
  | 'authentication_failed'
  | 'quota_exhausted'
  | 'rate_limited'
  | 'request_rejected'
  | 'content_filtered'
  | 'output_limit_reached'
  | 'timed_out'
  | 'unavailable'
  | 'provider_failed'
  | 'provider_incomplete'
  | 'provider_error'
  | 'provider_stream_ended'
  | 'provider_sdk_error'
  | 'adapter_protocol_error'
  | 'unexpected_provider_response'
  | 'internal_generation_error';

export interface AssistantResponseUsage {
  model: string;
  inputTokenCount?: number;
  outputTokenCount?: number;
  totalTokenCount?: number;
}

export interface AssistantResponseKnowledgeProvenance {
  releaseId: string;
  chunks: Array<{ documentVersionId: string; chunkId: string }>;
}

export interface AssistantResponseContextSelectedMemory {
  memoryId: string;
  version: number;
}

export interface AssistantResponseContextSelectedDocument {
  releaseId: string;
  documentVersionId: string;
  chunkId: string;
  contentHash: string;
}

export interface AssistantResponseContextProvenance {
  candidateId: 'sabio-ostar-context-v1' | 'sabio-canonical-library-v1' | 'sabio-organism-v1';
  policy: {
    id:
      | 'minimal-conversation-policy'
      | 'semilla-sabio-canonical-base-v1'
      | 'semilla-sabio-organism-v1';
    version: string;
    contentHash: string;
  };
  asOf: Date;
  route:
    | 'self-contained'
    | 'ordinary-remote-selection'
    | 'repair'
    | 'memory-transition'
    | 'shared-world-invitation'
    | 'explicit-document'
    | 'external-research';
  planHash: string;
  selector: {
    called: boolean;
    model: string;
    fallback: boolean;
  };
  continuityPortrait?: {
    sourceFingerprints: readonly string[];
  };
  sourceTurns: readonly { turnId: string; purpose: string }[];
  memories: readonly AssistantResponseContextSelectedMemory[];
  documents: readonly AssistantResponseContextSelectedDocument[];
  pendingEvents: readonly { eventId: string; type: string }[];
  generationGate: {
    status: 'open' | 'blocked';
    reasons: readonly string[];
  };
}

export type AssistantResponsePendingContextEventType =
  | 'memory_candidate_created'
  | 'memory_confirmed_created'
  | 'symbol_confirmed'
  | 'symbol_corrected'
  | 'symbol_deleted';

export type AssistantResponsePendingContextEventFailureCode =
  | 'invalid_payload'
  | 'target_not_found'
  | 'version_conflict'
  | 'idempotency_conflict'
  | 'source_not_found';

export interface AssistantResponsePendingContextEvent {
  eventId: string;
  type: AssistantResponsePendingContextEventType;
  targetMemoryId: string;
  payload: Readonly<Record<string, string | number | boolean | null>>;
  status: 'pending' | 'applied' | 'failed';
  attempts: number;
  appliedAt: Date | null;
  failureCode: AssistantResponsePendingContextEventFailureCode | null;
}

export interface AssistantResponseInferenceSelection {
  mode: 'deterministic' | 'openai';
  model: string;
  runtimeId?: 'local-deterministic-v1' | 'ostar-v1' | 'canonical-library-v1' | 'organism-v1';
  contextPolicy?:
    | 'conversation-context-v1'
    | 'context-convivencia-policy'
    | 'sabio-ostar-context-v1'
    | 'sabio-canonical-library-v1'
    | 'sabio-organism-v1';
}

export interface AssistantResponse {
  id: string;
  ownerId: string;
  conversationId: string;
  clientResponseId: string;
  sourceMessageId: string;
  status: AssistantResponseStatus;
  content: string;
  sequence: number;
  failureCode: 'generation_failed' | null;
  failureDiagnosticCode: AssistantResponseFailureDiagnosticCode | null;
  usage: AssistantResponseUsage | null;
  knowledgeProvenance: AssistantResponseKnowledgeProvenance | null;
  contextProvenance: AssistantResponseContextProvenance | null;
  pendingContextEvents: readonly AssistantResponsePendingContextEvent[];
  inferenceSelection?: AssistantResponseInferenceSelection;
  createdAt: Date;
  startedAt: Date | null;
  finishedAt: Date | null;
}

export const MAX_ASSISTANT_RESPONSE_LENGTH = 10_000;
