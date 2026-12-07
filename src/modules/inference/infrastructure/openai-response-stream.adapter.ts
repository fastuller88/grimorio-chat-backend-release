import OpenAI from 'openai';
import type {
  ResponseCreateParamsStreaming,
  ResponseStreamEvent,
} from 'openai/resources/responses/responses';
import {
  LanguageModelError,
  type LanguageModelCompletionMetadata,
  type LanguageModelPort,
  type LanguageModelStreamEvent,
} from '../../../definition-contract/language-model-transport';
import type { RequestBinding } from '../../../definition-contract/request-boundary';

export interface OpenAIResponsesClient {
  create(
    body: ResponseCreateParamsStreaming,
    options: { signal: AbortSignal },
  ): Promise<AsyncIterable<ResponseStreamEvent>>;
}

/** Provider transport only. The injected definition owns the entire request body. */
export class OpenAIResponseStreamAdapter<
  TInput extends { signal: AbortSignal },
> implements LanguageModelPort<TInput> {
  constructor(
    private readonly responses: OpenAIResponsesClient,
    private readonly binding: RequestBinding<
      TInput,
      ResponseCreateParamsStreaming,
      { signal: AbortSignal }
    >,
  ) {}

  async *streamResponse(input: TInput): AsyncIterable<LanguageModelStreamEvent> {
    try {
      const prepared = this.binding.prepare(input);
      const stream = await this.responses.create(prepared.request, prepared.options);

      let completed = false;
      for await (const event of stream) {
        if (event.type === 'response.output_text.delta') {
          if (event.delta.length > 0) {
            yield { type: 'text_delta', delta: event.delta };
          }
          continue;
        }
        if (event.type === 'response.completed') {
          completed = true;
          yield {
            type: 'completed',
            metadata: this.completionMetadata(event.response.model, event.response.usage),
          };
          continue;
        }
        if (event.type === 'response.failed') {
          throw new LanguageModelError(
            this.normalizeProviderCode(event.response.error?.code, 'provider_failed'),
          );
        }
        if (event.type === 'response.incomplete') {
          throw new LanguageModelError(
            event.response.incomplete_details?.reason === 'max_output_tokens'
              ? 'output_limit_reached'
              : event.response.incomplete_details?.reason === 'content_filter'
                ? 'content_filtered'
                : 'provider_incomplete',
          );
        }
        if (event.type === 'error') {
          throw new LanguageModelError(this.normalizeProviderCode(event.code, 'provider_error'));
        }
        if (event.type === 'response.refusal.delta' || event.type === 'response.refusal.done') {
          throw new LanguageModelError('request_rejected');
        }
      }

      if (!completed) {
        throw new LanguageModelError('provider_stream_ended');
      }
    } catch (error: unknown) {
      if (error instanceof LanguageModelError || input.signal.aborted) {
        throw error;
      }
      throw this.normalizeError(error);
    }
  }

  private completionMetadata(
    model: string,
    usage: { input_tokens: number; output_tokens: number; total_tokens: number } | null | undefined,
  ): LanguageModelCompletionMetadata {
    if (usage === null || usage === undefined) {
      return { model };
    }
    return {
      model,
      inputTokenCount: usage.input_tokens,
      outputTokenCount: usage.output_tokens,
      totalTokenCount: usage.total_tokens,
    };
  }

  private normalizeError(error: unknown): LanguageModelError {
    if (
      error instanceof OpenAI.AuthenticationError ||
      error instanceof OpenAI.PermissionDeniedError
    ) {
      return new LanguageModelError('authentication_failed');
    }
    if (error instanceof OpenAI.RateLimitError) {
      const normalized = this.normalizeProviderCode(error.code, 'provider_error');
      return new LanguageModelError(normalized === 'provider_error' ? 'rate_limited' : normalized);
    }
    if (
      error instanceof OpenAI.BadRequestError ||
      error instanceof OpenAI.NotFoundError ||
      error instanceof OpenAI.UnprocessableEntityError
    ) {
      return new LanguageModelError('request_rejected');
    }
    if (error instanceof OpenAI.APIConnectionTimeoutError) {
      return new LanguageModelError('timed_out');
    }
    if (error instanceof OpenAI.APIConnectionError || error instanceof OpenAI.InternalServerError) {
      return new LanguageModelError('unavailable');
    }
    if (error instanceof OpenAI.APIError) {
      const status: unknown = error.status;
      const fallback = this.normalizeStatus(typeof status === 'number' ? status : undefined);
      const normalized = this.normalizeProviderCode(error.code, 'provider_error');
      return new LanguageModelError(normalized === 'provider_error' ? fallback : normalized);
    }
    if (error instanceof TypeError) {
      return new LanguageModelError('adapter_protocol_error');
    }
    return new LanguageModelError('provider_sdk_error');
  }

  private normalizeStatus(status: number | undefined): LanguageModelError['code'] {
    if (status === 401 || status === 403) return 'authentication_failed';
    if (status === 408 || status === 504) return 'timed_out';
    if (status === 429) return 'rate_limited';
    if (status !== undefined && status >= 400 && status < 500) return 'request_rejected';
    if (status !== undefined && status >= 500) return 'unavailable';
    return 'provider_sdk_error';
  }

  private normalizeProviderCode(
    code: string | null | undefined,
    fallback: 'provider_failed' | 'provider_error',
  ): LanguageModelError['code'] {
    if (code === null || code === undefined) {
      return fallback;
    }
    const normalized = code.toLowerCase();
    if (normalized.includes('insufficient_quota') || normalized.includes('billing')) {
      return 'quota_exhausted';
    }
    if (normalized.includes('rate_limit')) {
      return 'rate_limited';
    }
    if (
      normalized.includes('auth') ||
      normalized.includes('api_key') ||
      normalized.includes('permission')
    ) {
      return 'authentication_failed';
    }
    if (normalized.includes('timeout')) {
      return 'timed_out';
    }
    if (normalized.includes('server_error') || normalized.includes('unavailable')) {
      return 'unavailable';
    }
    if (
      normalized.includes('invalid') ||
      normalized.includes('model') ||
      normalized.includes('not_found')
    ) {
      return 'request_rejected';
    }
    return fallback;
  }
}
