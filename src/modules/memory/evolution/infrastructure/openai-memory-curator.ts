import type { MemoryCuratorPort } from '../application/memory-curator.port';
import {
  buildMemoryCuratorProviderRequest,
  type MemoryCuratorProviderRequest,
} from '../application/memory-curator-request';
import { validateMemoryCuratorResult } from '../application/memory-proposal-validator';
import type {
  MemoryCuratorResult,
  MemoryEpisodeInput,
  MemoryProposal,
} from '../domain/memory-evolution';

export interface OpenAiMemoryCuratorClient {
  create(request: MemoryCuratorProviderRequest): Promise<unknown>;
}

interface ParsedOpenAiMemoryCuratorResponse {
  readonly result: MemoryCuratorResult;
  readonly providerOutcome: 'completed' | 'refused' | 'truncated' | 'invalid';
  readonly schemaOutcome: 'valid' | 'invalid' | 'not_available';
  readonly inputTokens: number | null;
  readonly outputTokens: number | null;
  readonly cachedInputTokens: number;
  readonly cacheWriteTokens: number;
  readonly reasoningTokens: number;
  readonly serviceTier?: string;
  readonly model?: string;
  readonly errorCategory?: string;
}

export class OpenAiMemoryCurator implements MemoryCuratorPort {
  constructor(
    private readonly client: OpenAiMemoryCuratorClient,
    private readonly now: () => number = () => Date.now(),
  ) {}

  prepare(input: MemoryEpisodeInput): MemoryCuratorProviderRequest {
    return buildMemoryCuratorProviderRequest(input);
  }

  async analyze(input: MemoryEpisodeInput): Promise<MemoryCuratorResult> {
    const startedAt = this.now();
    try {
      const response = await this.client.create(this.prepare(input));
      const parsed = parseOpenAiMemoryCuratorResponse(response);
      return {
        ...parsed.result,
        runtimeMetadata: {
          providerOutcome: parsed.providerOutcome,
          schemaOutcome: parsed.schemaOutcome,
          latencyMs: Math.max(0, this.now() - startedAt),
          inputTokens: parsed.inputTokens,
          outputTokens: parsed.outputTokens,
          cachedInputTokens: parsed.cachedInputTokens,
          cacheWriteTokens: parsed.cacheWriteTokens,
          reasoningTokens: parsed.reasoningTokens,
          ...(parsed.serviceTier === undefined ? {} : { serviceTier: parsed.serviceTier }),
          ...(parsed.model === undefined ? {} : { model: parsed.model }),
          ...(parsed.errorCategory === undefined ? {} : { errorCategory: parsed.errorCategory }),
        },
      };
    } catch (error: unknown) {
      return {
        outcome: 'invalid',
        abstentionReason: 'provider_request_failed',
        proposals: [],
        runtimeMetadata: {
          providerOutcome: 'error',
          schemaOutcome: 'not_available',
          latencyMs: Math.max(0, this.now() - startedAt),
          inputTokens: null,
          outputTokens: null,
          errorCategory: sanitizeOpenAiMemoryCuratorError(error),
        },
      };
    }
  }
}

export function parseOpenAiMemoryCuratorResponse(
  response: unknown,
): ParsedOpenAiMemoryCuratorResponse {
  const source = asRecord(response);
  const usage = asRecord(source?.usage);
  const inputTokens = safeTokenCount(usage?.input_tokens);
  const outputTokens = safeTokenCount(usage?.output_tokens);
  const inputDetails = asRecord(usage?.input_tokens_details);
  const outputDetails = asRecord(usage?.output_tokens_details);
  const cachedInputTokens = safeTokenCount(inputDetails?.cached_tokens) ?? 0;
  const cacheWriteTokens = safeTokenCount(inputDetails?.cache_write_tokens) ?? 0;
  const reasoningTokens = safeTokenCount(outputDetails?.reasoning_tokens) ?? 0;
  if (source?.status === 'incomplete')
    return parsedFailure(
      'truncated',
      'not_available',
      'provider_output_truncated',
      inputTokens,
      outputTokens,
    );
  if (hasRefusal(source?.output))
    return parsedFailure('refused', 'not_available', 'provider_refused', inputTokens, outputTokens);
  const outputText = extractOutputText(source);
  if (outputText.trim() === '')
    return parsedFailure(
      'invalid',
      'invalid',
      'structured_output_empty',
      inputTokens,
      outputTokens,
    );
  try {
    const value = JSON.parse(outputText) as unknown;
    const normalized = normalizeStructuredResult(value);
    if (normalized === null || validateMemoryCuratorResult(normalized) !== null)
      return parsedFailure(
        'invalid',
        'invalid',
        'structured_output_invalid',
        inputTokens,
        outputTokens,
      );
    return {
      result: normalized,
      providerOutcome: 'completed',
      schemaOutcome: 'valid',
      inputTokens,
      outputTokens,
      cachedInputTokens,
      cacheWriteTokens,
      reasoningTokens,
      ...(typeof source?.service_tier === 'string' ? { serviceTier: source.service_tier } : {}),
      ...(typeof source?.model === 'string' ? { model: source.model } : {}),
    };
  } catch {
    return parsedFailure(
      'invalid',
      'invalid',
      'structured_output_invalid_json',
      inputTokens,
      outputTokens,
    );
  }
}

function parsedFailure(
  providerOutcome: 'refused' | 'truncated' | 'invalid',
  schemaOutcome: 'invalid' | 'not_available',
  reason: string,
  inputTokens: number | null,
  outputTokens: number | null,
): ParsedOpenAiMemoryCuratorResponse {
  return {
    result: { outcome: providerOutcome, abstentionReason: reason, proposals: [] },
    providerOutcome,
    schemaOutcome,
    inputTokens,
    outputTokens,
    cachedInputTokens: 0,
    cacheWriteTokens: 0,
    reasoningTokens: 0,
    errorCategory: reason,
  } as const;
}

function normalizeStructuredResult(value: unknown): MemoryCuratorResult | null {
  const source = asRecord(value);
  if (source === null || !Array.isArray(source.proposals)) return null;
  const rawProposals = source.proposals as unknown[];
  const proposals = rawProposals.map((item): Record<string, unknown> => {
    const proposal = asRecord(item);
    if (proposal === null) return {};
    const normalized = { ...proposal };
    if (normalized.kind === null) delete normalized.kind;
    if (normalized.claim === null) delete normalized.claim;
    if (normalized.subject === null) delete normalized.subject;
    return normalized;
  });
  return {
    outcome: source.outcome as MemoryCuratorResult['outcome'],
    ...(typeof source.abstentionReason === 'string'
      ? { abstentionReason: source.abstentionReason }
      : {}),
    proposals: proposals as unknown as readonly MemoryProposal[],
  };
}

function extractOutputText(source: Record<string, unknown> | null): string {
  if (typeof source?.output_text === 'string') return source.output_text;
  if (!Array.isArray(source?.output)) return '';
  return (source.output as unknown[])
    .flatMap((item): unknown[] => {
      const output = asRecord(item);
      return output?.type === 'message' && Array.isArray(output.content)
        ? (output.content as unknown[])
        : [];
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
      const value = asRecord(item);
      return (
        value?.type === 'message' &&
        Array.isArray(value.content) &&
        value.content.some((content) => asRecord(content)?.type === 'refusal')
      );
    })
  );
}

function sanitizeOpenAiMemoryCuratorError(error: unknown): string {
  const source = asRecord(error);
  const status = source?.status;
  if (status === 401 || status === 403) return 'provider_authentication_error';
  if (status === 429) return 'provider_rate_limit_error';
  if (status === 408) return 'provider_timeout_error';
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
