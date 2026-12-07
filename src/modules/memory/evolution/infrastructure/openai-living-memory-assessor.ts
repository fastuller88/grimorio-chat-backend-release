import type {
  LivingMemoryAssessorExecutionResult,
  LivingMemoryAssessorInput,
  LivingMemoryAssessorPort,
  LivingMemoryAssessorRuntimeMetadata,
} from '../application/living-memory-assessor.port';
import {
  buildLivingMemoryAssessorProviderRequest,
  parseLivingMemoryAssessorResult,
  type LivingMemoryAssessorProviderRequest,
} from '../application/living-memory-assessor-request';

export interface OpenAiLivingMemoryAssessorClient {
  create(request: LivingMemoryAssessorProviderRequest): Promise<unknown>;
}

interface ParsedProviderResponse {
  readonly outcome: 'completed' | 'refused' | 'truncated' | 'invalid';
  readonly assessment?: NonNullable<
    Extract<LivingMemoryAssessorExecutionResult, { outcome: 'completed' }>['assessment']
  >;
  readonly metadata: Omit<LivingMemoryAssessorRuntimeMetadata, 'latencyMs'>;
}

export class OpenAiLivingMemoryAssessor implements LivingMemoryAssessorPort {
  constructor(
    private readonly client: OpenAiLivingMemoryAssessorClient,
    private readonly now: () => number = () => Date.now(),
  ) {}

  prepare(input: LivingMemoryAssessorInput): LivingMemoryAssessorProviderRequest {
    return buildLivingMemoryAssessorProviderRequest(input);
  }

  async assess(input: LivingMemoryAssessorInput): Promise<LivingMemoryAssessorExecutionResult> {
    const startedAt = this.now();
    try {
      const parsed = parseProviderResponse(await this.client.create(this.prepare(input)));
      const runtimeMetadata = Object.freeze({
        ...parsed.metadata,
        latencyMs: Math.max(0, this.now() - startedAt),
      });
      return parsed.outcome === 'completed' && parsed.assessment !== undefined
        ? Object.freeze({
            outcome: 'completed' as const,
            assessment: parsed.assessment,
            runtimeMetadata,
          })
        : Object.freeze({
            outcome: parsed.outcome as 'refused' | 'truncated' | 'invalid',
            runtimeMetadata,
          });
    } catch (error: unknown) {
      return Object.freeze({
        outcome: 'invalid' as const,
        runtimeMetadata: Object.freeze({
          providerOutcome: 'error' as const,
          schemaOutcome: 'not_available' as const,
          latencyMs: Math.max(0, this.now() - startedAt),
          inputTokens: null,
          outputTokens: null,
          cachedInputTokens: 0,
          reasoningTokens: 0,
          errorCategory: sanitizeError(error),
        }),
      });
    }
  }
}

function parseProviderResponse(response: unknown): ParsedProviderResponse {
  const source = asRecord(response);
  const usage = asRecord(source?.usage);
  const inputDetails = asRecord(usage?.input_tokens_details);
  const outputDetails = asRecord(usage?.output_tokens_details);
  const tokens = {
    inputTokens: safeTokenCount(usage?.input_tokens),
    outputTokens: safeTokenCount(usage?.output_tokens),
    cachedInputTokens: safeTokenCount(inputDetails?.cached_tokens) ?? 0,
    reasoningTokens: safeTokenCount(outputDetails?.reasoning_tokens) ?? 0,
  };
  const model = typeof source?.model === 'string' ? source.model : undefined;
  const serviceTier = typeof source?.service_tier === 'string' ? source.service_tier : undefined;
  if (source?.status === 'incomplete') {
    return failure('truncated', 'provider_output_truncated', tokens, model, serviceTier);
  }
  if (hasRefusal(source?.output)) {
    return failure('refused', 'provider_refused', tokens, model, serviceTier);
  }
  const outputText = extractOutputText(source);
  if (outputText.trim() === '') {
    return failure('invalid', 'structured_output_empty', tokens, model, serviceTier, 'invalid');
  }
  try {
    const assessment = parseLivingMemoryAssessorResult(JSON.parse(outputText) as unknown);
    if (assessment === null) {
      return failure('invalid', 'structured_output_invalid', tokens, model, serviceTier, 'invalid');
    }
    return {
      outcome: 'completed',
      assessment,
      metadata: {
        providerOutcome: 'completed',
        schemaOutcome: 'valid',
        ...tokens,
        ...(model === undefined ? {} : { model }),
        ...(serviceTier === undefined ? {} : { serviceTier }),
      },
    };
  } catch {
    return failure(
      'invalid',
      'structured_output_invalid_json',
      tokens,
      model,
      serviceTier,
      'invalid',
    );
  }
}

function failure(
  outcome: 'refused' | 'truncated' | 'invalid',
  errorCategory: string,
  tokens: Pick<
    LivingMemoryAssessorRuntimeMetadata,
    'inputTokens' | 'outputTokens' | 'cachedInputTokens' | 'reasoningTokens'
  >,
  model: string | undefined,
  serviceTier: string | undefined,
  schemaOutcome: 'invalid' | 'not_available' = 'not_available',
): ParsedProviderResponse {
  return {
    outcome,
    metadata: {
      providerOutcome: outcome,
      schemaOutcome,
      ...tokens,
      ...(model === undefined ? {} : { model }),
      ...(serviceTier === undefined ? {} : { serviceTier }),
      errorCategory,
    },
  };
}

function extractOutputText(source: Record<string, unknown> | null): string {
  if (typeof source?.output_text === 'string') return source.output_text;
  if (!Array.isArray(source?.output)) return '';
  return source.output
    .flatMap((item): unknown[] => {
      const output = asRecord(item);
      return output?.type === 'message' && Array.isArray(output.content) ? output.content : [];
    })
    .flatMap((item) => {
      const content = asRecord(item);
      return content?.type === 'output_text' && typeof content.text === 'string'
        ? [content.text]
        : [];
    })
    .join('');
}

function hasRefusal(output: unknown): boolean {
  return (
    Array.isArray(output) &&
    output.some((item) => {
      const message = asRecord(item);
      return (
        message?.type === 'message' &&
        Array.isArray(message.content) &&
        message.content.some((content) => asRecord(content)?.type === 'refusal')
      );
    })
  );
}

function sanitizeError(error: unknown): string {
  const source = asRecord(error);
  const status = source?.status;
  if (status === 401 || status === 403) return 'provider_authentication_error';
  if (status === 408) return 'provider_timeout_error';
  if (status === 429) return 'provider_rate_limit_error';
  if (typeof status === 'number' && status >= 500) return 'provider_unavailable_error';
  if (typeof status === 'number' && status >= 400) return 'provider_request_error';
  return 'provider_transport_error';
}

function safeTokenCount(value: unknown): number | null {
  return Number.isInteger(value) && Number(value) >= 0 ? Number(value) : null;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}
